import type { CreateNotificationInput, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationFilters } from "../../domain/notification/notification.repository.ts";

export interface SendNotification {
  execute(input: CreateNotificationInput): Promise<Notification>;
}

export interface GetNotification {
  execute(id: string): Promise<Notification>;
}

export interface ListNotifications {
  execute(filters: NotificationFilters): Promise<Notification[]>;
}
