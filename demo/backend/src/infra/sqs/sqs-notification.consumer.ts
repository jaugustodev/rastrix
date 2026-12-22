import { DeleteMessageCommand, ReceiveMessageCommand, type Message, type SQSClient } from "@aws-sdk/client-sqs";
import type { Logger } from "../../shared/logger.ts";
import type { ProcessNotification } from "../../application/contracts/notification/process-notification.ts";
import { traceConsumer } from "../observability/tracing.ts";

export class SqsNotificationConsumer {
  #stopping = false;
  readonly #abortController = new AbortController();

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
    this.#abortController.abort();
  }

  async poll(): Promise<void> {
    const messages = await this.receive();

    await Promise.all(messages.map((message) => this.handle(message)));
  }

  private async receive(): Promise<Message[]> {
    try {
      const { Messages = [] } = await this.client.send(
        new ReceiveMessageCommand({
          QueueUrl: this.queueUrl,
          MaxNumberOfMessages: 10,
          WaitTimeSeconds: 20,
        }),
        { abortSignal: this.#abortController.signal },
      );
      return Messages;
    } catch (error) {
      if (this.#stopping) {
        return [];
      }
      throw error;
    }
  }

  private async handle(message: Message): Promise<void> {
    await traceConsumer(
      "process notification",
      this.extractHeaders(message.MessageAttributes),
      async () => {
        await this.processNotification.execute(message.Body ?? "");
        await this.client.send(
          new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: message.ReceiptHandle }),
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
