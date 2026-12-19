import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { CreateNotificationInput } from "../../../domain/contracts/notification/notification.ts";

export interface SendNotification {
  execute(input: CreateNotificationInput): Promise<Notification>;
}