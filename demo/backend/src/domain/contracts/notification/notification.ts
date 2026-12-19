import type { Channel, NotificationStatus } from "../../notification/notification.entity.ts";

export interface CreateNotificationInput {
  channel: Channel;
  recipient: string;
  subject?: string | undefined;
  message: string;
}

export interface RestoreNotificationInput {
  id: string;
  channel: Channel;
  recipient: string;
  subject: string | undefined;
  message: string;
  status: NotificationStatus;
  failureReason: string | undefined;
  createdAt: Date;
  sentAt: Date | undefined;
}
