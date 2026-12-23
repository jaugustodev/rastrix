import type { Notification } from "../../domain/notification/notification.entity.ts";
import type { ListNotifications } from "../contracts/notification/list-notifications.ts";
import type { NotificationFilters } from "../contracts/notification/notification-repository.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";

export class ListNotificationsUseCase implements ListNotifications {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(filters: NotificationFilters): Promise<Notification[]> {
    return this.repository.findAll(filters);
  }
}
