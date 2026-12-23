import type { Pool } from "pg";
import type {
  NotificationNotSentLogRepository,
  NotSentLogEntry,
} from "../../../../application/contracts/notification/notification-not-sent-log-repository.ts";
import { NotificationRepositoryError } from "../../../../domain/notification/notification.errors.ts";

export class PostgresNotificationNotSentLogRepository implements NotificationNotSentLogRepository {
  constructor(private readonly pool: Pool) {}

  async save(entry: NotSentLogEntry): Promise<void> {
    try {
      await this.pool.query("CALL record_notification_not_sent($1, $2, $3, $4, $5, $6, $7)", [
        entry.notificationId,
        entry.channel,
        entry.errorType,
        entry.provider,
        entry.providerError ?? null,
        entry.errorMessage ?? null,
        entry.attempts,
      ]);
    } catch (error) {
      throw new NotificationRepositoryError(`Recording the failure of notification ${entry.notificationId} failed`, {
        cause: error,
      });
    }
  }
}
