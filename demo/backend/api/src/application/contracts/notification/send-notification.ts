import type { Notification, CreateNotificationInput } from "@rastrix-demo/domain";

export interface SendNotification {
  execute(input: CreateNotificationInput): Promise<Notification>;
}