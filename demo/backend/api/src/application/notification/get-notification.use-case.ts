import {
  NotificationNotFoundError,
  type Notification,
  type NotificationRepository,
} from "@rastrix-demo/domain";
import type { GetNotification } from "../contracts/notification/get-notification.ts";

export class GetNotificationUseCase implements GetNotification {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(id: string): Promise<Notification> {
    const notification: Notification | undefined = await this.repository.findById(id);
    if (notification === undefined) {
      throw new NotificationNotFoundError(id);
    }
    return notification;
  }
}
