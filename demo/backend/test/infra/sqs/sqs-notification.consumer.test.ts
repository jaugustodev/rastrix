import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SqsNotificationConsumer } from "../../../src/infra/sqs/sqs-notification.consumer.ts";

const queueUrl = "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email";

function message(id: string, receiveCount = "1"): Message {
  return {
    MessageId: `message-${id}`,
    ReceiptHandle: `receipt-${id}`,
    Body: id,
    Attributes: { ApproximateReceiveCount: receiveCount },
  };
}

describe("SqsNotificationConsumer", () => {
  const send = vi.fn();
  const processNotification = { execute: vi.fn() };
  const logger = { info: vi.fn(), error: vi.fn() };
  let consumer: SqsNotificationConsumer;

  function receive(messages: Message[]) {
    send.mockImplementation(async (command) =>
      command instanceof ReceiveMessageCommand ? { Messages: messages } : {},
    );
  }

  function sentCommands<T>(type: new (...args: never[]) => T): T[] {
    return send.mock.calls.map(([command]) => command).filter((command) => command instanceof type);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    processNotification.execute.mockResolvedValue({ retryAfterSeconds: undefined });
    consumer = new SqsNotificationConsumer(
      { send } as unknown as SQSClient,
      queueUrl,
      processNotification,
      logger,
    );
  });

  it("asks its queue for up to 10 messages, waiting up to 20 seconds, with the receive count", async () => {
    receive([]);

    await consumer.poll();

    const [command] = sentCommands(ReceiveMessageCommand);
    expect(command?.input).toEqual({
      QueueUrl: queueUrl,
      MaxNumberOfMessages: 10,
      WaitTimeSeconds: 20,
      MessageSystemAttributeNames: ["ApproximateReceiveCount"],
    });
  });

  it("processes the notification id of each message and then deletes the message", async () => {
    receive([message("a"), message("b")]);

    await consumer.poll();

    expect(processNotification.execute).toHaveBeenCalledWith("a", 1);
    expect(processNotification.execute).toHaveBeenCalledWith("b", 1);
    expect(sentCommands(DeleteMessageCommand).map((command) => command.input)).toEqual([
      { QueueUrl: queueUrl, ReceiptHandle: "receipt-a" },
      { QueueUrl: queueUrl, ReceiptHandle: "receipt-b" },
    ]);
  });

  it("passes the receive count as the attempt number", async () => {
    receive([message("a", "3")]);

    await consumer.poll();

    expect(processNotification.execute).toHaveBeenCalledWith("a", 3);
  });

  it("treats a message without a receive count as the first attempt and a message without a body as an empty id", async () => {
    receive([{ MessageId: "message-x", ReceiptHandle: "receipt-x" }]);

    await consumer.poll();

    expect(processNotification.execute).toHaveBeenCalledWith("", 1);
  });

  it("asks SQS to bring the message back later instead of deleting it when a retry is wanted", async () => {
    receive([message("a")]);
    processNotification.execute.mockResolvedValue({ retryAfterSeconds: 60 });

    await consumer.poll();

    expect(sentCommands(DeleteMessageCommand)).toEqual([]);
    expect(sentCommands(ChangeMessageVisibilityCommand).map((command) => command.input)).toEqual([
      { QueueUrl: queueUrl, ReceiptHandle: "receipt-a", VisibilityTimeout: 60 },
    ]);
  });

  it("continues the trace that the API started, using the message attributes", async () => {
    receive([
      {
        ...message("a"),
        MessageAttributes: {
          traceparent: { DataType: "String", StringValue: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01" },
        },
      },
    ]);

    await consumer.poll();

    expect(processNotification.execute).toHaveBeenCalledWith("a", 1);
  });

  it("does not delete a message whose processing failed, so the queue delivers it again", async () => {
    const error = new Error("Notification a not found");
    receive([message("a"), message("b")]);
    processNotification.execute.mockImplementation(async (id: string) => {
      if (id === "a") throw error;
      return { retryAfterSeconds: undefined };
    });

    await consumer.poll();

    expect(sentCommands(DeleteMessageCommand).map((command) => command.input.ReceiptHandle)).toEqual([
      "receipt-b",
    ]);
    expect(logger.error).toHaveBeenCalledWith({ err: error, messageId: "message-a" }, "Message processing failed");
  });

  it("processes nothing when the queue has no messages", async () => {
    receive([]);

    await consumer.poll();

    expect(processNotification.execute).not.toHaveBeenCalled();
    expect(sentCommands(DeleteMessageCommand)).toEqual([]);
  });

  it("processes nothing when SQS answers without a message list", async () => {
    send.mockResolvedValue({});

    await consumer.poll();

    expect(processNotification.execute).not.toHaveBeenCalled();
  });

  it("lets a failure to read the queue reach the caller", async () => {
    send.mockRejectedValue(new Error("Could not load credentials from any providers"));

    await expect(consumer.poll()).rejects.toThrow("Could not load credentials from any providers");
  });

  describe("stop", () => {
    it("finishes the receive that was waiting and its messages, then start returns", async () => {
      send.mockImplementation(async (command) => {
        if (command instanceof ReceiveMessageCommand) {
          consumer.stop();
          return { Messages: [message("a")] };
        }
        return {};
      });

      await consumer.start();

      expect(sentCommands(ReceiveMessageCommand)).toHaveLength(1);
      expect(processNotification.execute).toHaveBeenCalledWith("a", 1);
      expect(sentCommands(DeleteMessageCommand).map((command) => command.input.ReceiptHandle)).toEqual([
        "receipt-a",
      ]);
    });
  });
});
