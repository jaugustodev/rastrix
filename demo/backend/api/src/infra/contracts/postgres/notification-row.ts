import type { Channel, NotificationStatus } from "@rastrix-demo/domain";

export interface NotificationRow {
  id: string;
  channel: Channel;
  recipient: string;
  subject: string | null;
  message: string;
  status: NotificationStatus;
  failure_reason: string | null;
  created_at: Date;
  sent_at: Date | null;
}
