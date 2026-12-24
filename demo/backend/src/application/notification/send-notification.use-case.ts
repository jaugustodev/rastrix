import { Notification } from "../../domain/notification/notification.entity.ts";
import type { CreateNotificationInput } from "../../domain/contracts/notification/notification.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";
import type { Logger } from "../../shared/logger.ts";
import type { NotificationQueue } from "../contracts/notification/notification-queue.ts";
import type { HtmlSanitizer } from "../contracts/notification/html-sanitizer.ts";
import type { SendNotification } from "../contracts/notification/send-notification.ts";

export class SendNotificationUseCase implements SendNotification {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly queue: NotificationQueue,
    private readonly sanitizer: HtmlSanitizer,
    private readonly logger: Logger,
  ) {}

  async execute(input: CreateNotificationInput): Promise<Notification> {
    const html = input.html === undefined ? undefined : await this.sanitizer.sanitize(input.html);
    const notification: Notification = Notification.create({ ...input, html });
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
