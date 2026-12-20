import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type MessageAttributeValue,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import { propagation, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace, type TextMapGetter } from "@opentelemetry/api";
import type { Logger } from "../../shared/logger.ts";
import type { ProcessNotification } from "../../application/contracts/notification/process-notification.ts";

type MessageAttributes = Record<string, MessageAttributeValue>;

const messageAttributesGetter: TextMapGetter<MessageAttributes> = {
  keys: (attributes) => Object.keys(attributes),
  get: (attributes, key) => attributes[key]?.StringValue,
};

const tracer = trace.getTracer("rastrix-demo-worker");

export class SqsNotificationConsumer {
  constructor(
    private readonly client: SQSClient,
    private readonly queueUrl: string,
    private readonly processNotification: ProcessNotification,
    private readonly logger: Logger,
  ) {}

  async start(): Promise<void> {
    while (true) {
      await this.poll();
    }
  }

  async poll(): Promise<void> {
    const { Messages = [] } = await this.client.send(
      new ReceiveMessageCommand({
        QueueUrl: this.queueUrl,
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: 20,
      }),
    );

    await Promise.all(Messages.map((message) => this.handle(message)));
  }

  private async handle(message: Message): Promise<void> {
    const producerContext = propagation.extract(
      ROOT_CONTEXT,
      message.MessageAttributes ?? {},
      messageAttributesGetter,
    );

    await tracer.startActiveSpan(
      "process notification",
      { kind: SpanKind.CONSUMER },
      producerContext,
      async (span) => {
        try {
          await this.processNotification.execute(message.Body ?? "");
          await this.client.send(
            new DeleteMessageCommand({ QueueUrl: this.queueUrl, ReceiptHandle: message.ReceiptHandle }),
          );
        } catch (error) {
          span.setStatus({ code: SpanStatusCode.ERROR });
          this.logger.error({ err: error, messageId: message.MessageId }, "Message processing failed");
        } finally {
          span.end();
        }
      },
    );
  }
}
