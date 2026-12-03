import type { Notification } from "../../domain/notification/notification.entity.ts";
import type {
  NotificationFilters,
  NotificationRepository,
} from "../../domain/notification/notification.repository.ts";

export class ListNotificationsUseCase {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(filters: NotificationFilters): Promise<Notification[]> {
    return this.repository.findAll(filters);
  }
}
