import type { Channel, NotificationStatus } from "../../domain/notification/notification.entity.ts";

export interface NotificationResponse {
  id: string;
  channel: Channel;
  recipient: string;
  subject: string | undefined;
  message: string;
  status: NotificationStatus;
  failureReason: string | undefined;
  createdAt: string;
  sentAt: string | undefined;
}
