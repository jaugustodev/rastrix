import {
  DeleteMessageCommand,
  ReceiveMessageCommand,
  type Message,
  type SQSClient,
} from "@aws-sdk/client-sqs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SqsNotificationConsumer } from "../../../src/infra/sqs/sqs-notification.consumer.ts";

const queueUrl = "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email";

function message(id: string): Message {
  return { MessageId: `message-${id}`, ReceiptHandle: `receipt-${id}`, Body: id };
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
    processNotification.execute.mockResolvedValue(undefined);
    consumer = new SqsNotificationConsumer(
      { send } as unknown as SQSClient,
      queueUrl,
      processNotification,
      logger,
    );
  });

  it("asks its queue for up to 10 messages, waiting up to 20 seconds", async () => {
    receive([]);

    await consumer.poll();

    const [command] = sentCommands(ReceiveMessageCommand);
    expect(command?.input).toEqual({ QueueUrl: queueUrl, MaxNumberOfMessages: 10, WaitTimeSeconds: 20 });
  });

  it("processes the notification id of each message and then deletes the message", async () => {
    receive([message("a"), message("b")]);

    await consumer.poll();

    expect(processNotification.execute).toHaveBeenCalledWith("a");
    expect(processNotification.execute).toHaveBeenCalledWith("b");
    expect(sentCommands(DeleteMessageCommand).map((command) => command.input)).toEqual([
      { QueueUrl: queueUrl, ReceiptHandle: "receipt-a" },
      { QueueUrl: queueUrl, ReceiptHandle: "receipt-b" },
    ]);
  });

  it("does not delete a message whose processing failed, so the queue delivers it again", async () => {
    const error = new Error("Notification a not found");
    receive([message("a"), message("b")]);
    processNotification.execute.mockImplementation(async (id: string) => {
      if (id === "a") throw error;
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

  it("lets a failure to read the queue reach the caller", async () => {
    send.mockRejectedValue(new Error("Could not load credentials from any providers"));

    await expect(consumer.poll()).rejects.toThrow("Could not load credentials from any providers");
  });

  describe("stop", () => {
    it("finishes the messages it already received, then start returns", async () => {
      send.mockImplementation(async (command) => {
        if (command instanceof ReceiveMessageCommand) {
          consumer.stop();
          return { Messages: [message("a")] };
        }
        return {};
      });

      await consumer.start();

      expect(sentCommands(ReceiveMessageCommand)).toHaveLength(1);
      expect(processNotification.execute).toHaveBeenCalledWith("a");
      expect(sentCommands(DeleteMessageCommand).map((command) => command.input.ReceiptHandle)).toEqual([
        "receipt-a",
      ]);
    });

    it("cancels a receive that is still waiting for messages, so start returns right away", async () => {
      send.mockImplementation(
        (_command, options: { abortSignal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            options.abortSignal.addEventListener("abort", () => {
              const error = new Error("Request aborted");
              error.name = "AbortError";
              reject(error);
            });
          }),
      );

      const running = consumer.start();
      consumer.stop();

      await expect(running).resolves.toBeUndefined();
      expect(processNotification.execute).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
    });
  });
});
