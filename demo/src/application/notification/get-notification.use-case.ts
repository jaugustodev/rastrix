import type { Notification } from "../../domain/notification/notification.entity.ts";
import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { NotificationRepository } from "../../domain/notification/notification.repository.ts";

export class GetNotificationUseCase {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(id: string): Promise<Notification> {
    const notification = await this.repository.findById(id);
    if (notification === undefined) {
      throw new NotificationNotFoundError(id);
    }
    return notification;
  }
}
