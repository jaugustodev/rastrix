import type { Notification } from "../../../domain/notification/notification.entity.ts";

export interface NotificationQueue {
  enqueue(notification: Notification): Promise<void>;
}
