import type { Pool } from "pg";
import type {
  NotificationSentLogRepository,
  SentLogEntry,
} from "../../../../application/contracts/notification/notification-sent-log-repository.ts";
import { NotificationRepositoryError } from "../../../../domain/notification/notification.errors.ts";

export class PostgresNotificationSentLogRepository implements NotificationSentLogRepository {
  constructor(private readonly pool: Pool) {}

  async save(entry: SentLogEntry): Promise<void> {
    try {
      await this.pool.query("CALL record_notification_sent($1, $2, $3, $4, $5)", [
        entry.notificationId,
        entry.channel,
        entry.provider,
        entry.providerMessageId ?? null,
        entry.attempts,
      ]);
    } catch (error) {
      throw new NotificationRepositoryError(`Recording the send of notification ${entry.notificationId} failed`, {
        cause: error,
      });
    }
  }
}
