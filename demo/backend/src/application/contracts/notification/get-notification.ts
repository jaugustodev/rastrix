import type { Notification } from "../../../domain/notification/notification.entity.ts";

export interface GetNotification {
  execute(id: string): Promise<Notification>;
}