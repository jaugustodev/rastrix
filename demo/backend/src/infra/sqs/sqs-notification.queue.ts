import { SendMessageCommand, type SQSClient } from "@aws-sdk/client-sqs";
import type { Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationQueue } from "../../application/contracts/notification/notification-queue.ts";
import type { QueueUrls } from "../contracts/sqs/queue-urls.ts";

export class SqsNotificationQueue implements NotificationQueue {
  constructor(
    private readonly client: SQSClient,
    private readonly queueUrls: QueueUrls,
  ) {}

  async enqueue(notification: Notification): Promise<void> {
    await this.client.send(
      new SendMessageCommand({
        QueueUrl: this.queueUrls[notification.channel],
        MessageBody: notification.id,
      }),
    );
  }
}
