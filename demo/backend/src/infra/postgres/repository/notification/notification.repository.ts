import type { Pool, QueryResultRow } from "pg";
import type { NotificationFilters } from "../../../../application/contracts/notification/notification-filters.ts";
import type { NotificationRepository } from "../../../../application/contracts/notification/notification-repository.ts";
import type { Notification } from "../../../../domain/notification/notification.entity.ts";
import { NotificationRepositoryError } from "../../../../domain/notification/notification.errors.ts";
import type { NotificationRow } from "../../../contracts/postgres/notification-row.ts";
import { toNotification } from "../../mappers/notification-row.mapper.ts";

export class PostgresNotificationRepository implements NotificationRepository {
  constructor(private readonly pool: Pool) {}

  async save(notification: Notification): Promise<void> {
    await this.#query(
      "CALL save_notification($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      [
        notification.id,
        notification.channel,
        notification.recipient,
        notification.subject ?? null,
        notification.message,
        notification.status,
        notification.failureReason ?? null,
        notification.createdAt,
        notification.sentAt ?? null,
      ],
      `Saving notification ${notification.id} failed`,
    );
  }

  async findById(id: string): Promise<Notification | undefined> {
    const [row] = await this.#query<NotificationRow>(
      "SELECT * FROM find_notification_by_id($1)",
      [id],
      `Finding notification ${id} failed`,
    );

    return row === undefined ? undefined : toNotification(row);
  }

  async claim(id: string): Promise<Notification | undefined> {
    const [row] = await this.#query<NotificationRow>(
      "SELECT * FROM claim_notification($1)",
      [id],
      `Claiming notification ${id} failed`,
    );

    return row === undefined ? undefined : toNotification(row);
  }

  async release(id: string): Promise<void> {
    await this.#query("CALL release_notification($1)", [id], `Releasing notification ${id} failed`);
  }

  async findAll(filters: NotificationFilters): Promise<Notification[]> {
    const rows = await this.#query<NotificationRow>(
      "SELECT * FROM list_notifications($1, $2)",
      [filters.channel ?? null, filters.status ?? null],
      "Listing notifications failed",
    );

    return rows.map(toNotification);
  }

  async count(): Promise<number> {
    const [row] = await this.#query<{ total: number }>(
      "SELECT total FROM notification_count",
      [],
      "Counting notifications failed",
    );

    return row?.total ?? 0;
  }

  async #query<Row extends QueryResultRow>(sql: string, values: unknown[], failureMessage: string): Promise<Row[]> {
    try {
      const result = await this.pool.query<Row>(sql, values);
      return result.rows;
    } catch (error) {
      throw new NotificationRepositoryError(failureMessage, { cause: error });
    }
  }
}
