import type { Notification } from "../../domain/notification/notification.entity.ts";
import type {
  NotificationFilters,
  NotificationRepository,
} from "../../domain/notification/notification.repository.ts";
import type { ListNotifications } from "./notification.use-cases.ts";

export class ListNotificationsUseCase implements ListNotifications {
  constructor(private readonly repository: NotificationRepository) {}

  async execute(filters: NotificationFilters): Promise<Notification[]> {
    return this.repository.findAll(filters);
  }
}
