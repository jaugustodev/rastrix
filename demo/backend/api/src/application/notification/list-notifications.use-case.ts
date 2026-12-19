import type { Notification, NotificationFilters, NotificationRepository } from "@rastrix-demo/domain";
import type { ListNotifications } from "../contracts/notification/list-notifications.ts";

export class ListNotificationsUseCase implements ListNotifications {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(filters: NotificationFilters): Promise<Notification[]> {
    return this.repository.findAll(filters);
  }
}
