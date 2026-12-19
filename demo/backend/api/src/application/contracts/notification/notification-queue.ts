import type { Notification } from "@rastrix-demo/domain";

export interface NotificationQueue {
  enqueue(notification: Notification): Promise<void>;
}
