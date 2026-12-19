import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationFilters } from "./notification-filters.ts";

export interface ListNotifications {
  execute(filters: NotificationFilters): Promise<Notification[]>;
}
