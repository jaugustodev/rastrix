import type { Notification, NotificationFilters } from "@rastrix-demo/domain";

export interface ListNotifications {
  execute(filters: NotificationFilters): Promise<Notification[]>;
}
