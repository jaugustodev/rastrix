import type { Channel } from "../../../domain/notification/notification.entity.ts";

export interface SentLogEntry {
  notificationId: string;
  channel: Channel;
  provider: string;
  providerMessageId: string | undefined;
  attempts: number;
}

export interface NotificationSentLogRepository {
  save(entry: SentLogEntry): Promise<void>;
}
