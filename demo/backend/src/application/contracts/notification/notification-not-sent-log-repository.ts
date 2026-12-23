import type { Channel } from "../../../domain/notification/notification.entity.ts";

export type NotSentErrorType = "rejected_by_provider" | "invalid_request" | "retries_exhausted" | "not_processed_in_time";

export interface NotSentLogEntry {
  notificationId: string;
  channel: Channel;
  errorType: NotSentErrorType;
  provider: string;
  providerError: string | undefined;
  errorMessage: string | undefined;
  attempts: number;
}

export interface NotificationNotSentLogRepository {
  save(entry: NotSentLogEntry): Promise<void>;
}
