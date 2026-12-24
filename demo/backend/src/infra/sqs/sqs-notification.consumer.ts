import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import type { Logger } from "../../shared/logger.ts";
import type { ProcessNotification } from "../../application/contracts/notification/process-notification.ts";
import { traceConsumer } from "../observability/tracing.ts";

export class SqsNotificationConsumer {
  #stopping = false;

  constructor(
    private readonly client: SQSClient,
    private readonly queueUrl: string,
    private readonly processNotification: ProcessNotification,
    private readonly logger: Logger,
  ) {}

  async start(): Promise<void> {
    while (!this.#stopping) {
      await this.poll();
    }
  }

  stop(): void {
    this.#stopping = true;
  }

  async poll(): Promise<void> {
    const { Messages = [] } = await this.client.send(
      new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: 20,
        MessageSystemAttributeNames: ["ApproximateReceiveCount"],
      }),
    );

    await Promise.all(Messages.map((message) => this.handle(message)));
  }

  private async handle(message: Message): Promise<void> {
    await traceConsumer(
      "process notification",
      this.extractHeaders(message.MessageAttributes),
      async () => {
        const attempt = Number(message.Attributes?.ApproximateReceiveCount ?? "1");
        const { retryAfterSeconds } = await this.processNotification.execute(message.Body ?? "", attempt);

        if (retryAfterSeconds === undefined) {
          await this.client.send(
            new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: message.ReceiptHandle }),
          );
          return;
        }

        await this.client.send(
          new ChangeMessageVisibilityCommand({
            QueueUrl: this.queueUrl,
            ReceiptHandle: message.ReceiptHandle,
            VisibilityTimeout: retryAfterSeconds,
          }),
        );
      },
      (error) => this.logger.error({ err: error, messageId: message.MessageId }, "Message processing failed"),
    );
  }

  private extractHeaders(attributes: Message["MessageAttributes"]): Record<string, string | undefined> {
    if (!attributes) return {};
    return Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, value.StringValue]));
  }
}
