import { SendMessageCommand, type SQSClient } from "@aws-sdk/client-sqs";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { describe, expect, it, vi } from "vitest";
import { SqsNotificationQueue } from "../../../src/infra/sqs/sqs-notification.queue.ts";

const queueUrls = {
  email: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email",
  sms: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms",
};

function makeQueue() {
  const send = vi.fn().mockResolvedValue({ MessageId: "message-1" });
  const queue = new SqsNotificationQueue({ send } as unknown as SQSClient, queueUrls);
  return { queue, send };
}

describe("SqsNotificationQueue", () => {
  it("sends only the notification id to the email queue", async () => {
    const { queue, send } = makeQueue();
    const email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });

    await queue.enqueue(email);

    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(SendMessageCommand);
    expect(command.input).toEqual({ QueueUrl: queueUrls.email, MessageBody: email.id });
  });

  it("sends an sms to the sms queue", async () => {
    const { queue, send } = makeQueue();
    const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });

    await queue.enqueue(sms);

    expect(send.mock.calls[0]?.[0].input.QueueUrl).toBe(queueUrls.sms);
  });

  it("lets a failure of SQS reach the caller", async () => {
    const { queue, send } = makeQueue();
    send.mockRejectedValue(new Error("Could not load credentials from any providers"));
    const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });

    await expect(queue.enqueue(sms)).rejects.toThrow("Could not load credentials from any providers");
  });
});
