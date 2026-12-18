import type { Channel } from "../../notification/notification.entity.ts";

export interface CreateNotificationInput {
  channel: Channel;
  recipient: string;
  subject?: string | undefined;
  message: string;
}
