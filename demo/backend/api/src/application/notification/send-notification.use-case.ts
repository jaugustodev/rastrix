import {
  Notification,
  type CreateNotificationInput,
  type NotificationRepository,
} from "@rastrix-demo/domain";
import type { Logger } from "@rastrix-demo/shared";
import type { NotificationQueue } from "../contracts/notification/notification-queue.ts";
import type { SendNotification } from "../contracts/notification/send-notification.ts";

export class SendNotificationUseCase implements SendNotification {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly queue: NotificationQueue,
    private readonly logger: Logger,
  ) {}

  async execute(input: CreateNotificationInput): Promise<Notification> {
    const notification: Notification = Notification.create(input);
    await this.repository.save(notification);

    try {
      await this.queue.enqueue(notification);
    } catch (error) {
      this.logger.error(
        { err: error, notificationId: notification.id, channel: notification.channel },
        "Notification enqueue failed",
      );
    }

    return notification;
  }
}
