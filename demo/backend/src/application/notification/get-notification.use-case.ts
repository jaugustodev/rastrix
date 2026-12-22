import type { Notification } from "../../domain/notification/notification.entity.ts";
import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { GetNotification } from "../contracts/notification/get-notification.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";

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
