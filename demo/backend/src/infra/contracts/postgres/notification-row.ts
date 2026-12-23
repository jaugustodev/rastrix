import type { Channel, NotificationStatus } from "../../../domain/notification/notification.entity.ts";

export interface NotificationRow {
  id: string;
  channel: Channel;
  recipient: string;
  subject: string | null;
  message: string;
  html: string | null;
  status: NotificationStatus;
  failure_reason: string | null;
  created_at: Date;
  sent_at: Date | null;
}
