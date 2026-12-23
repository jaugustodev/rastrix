import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationRepositoryError } from "../../../src/domain/notification/notification.errors.ts";
import { PostgresNotificationRepository } from "../../../src/infra/postgres/repository/notification/notification.repository.ts";
import { PostgresNotificationSentLogRepository } from "../../../src/infra/postgres/repository/notification/notification-sent-log.repository.ts";
import { createTestDatabase } from "./test-database.ts";

describe("PostgresNotificationSentLogRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresNotificationRepository;
  let sentLog: PostgresNotificationSentLogRepository;
  let email: Notification;

  beforeAll(async () => {
    pool = new Pool({ connectionString: await createTestDatabase("sent_log") });
    repository = new PostgresNotificationRepository(pool);
    sentLog = new PostgresNotificationSentLogRepository(pool);
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE notifications CASCADE");
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
    await repository.save(email);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("records a sent notification, with the time it was recorded", async () => {
    await sentLog.save({
      notificationId: email.id,
      channel: "email",
      provider: "ses",
      providerMessageId: "ses-message-1",
      attempts: 2,
    });

    const { rows } = await pool.query(
      "SELECT channel, provider, provider_message_id, attempts, sent_at FROM notification_send_log WHERE notification_id = $1",
      [email.id],
    );
    expect(rows).toEqual([
      { channel: "email", provider: "ses", provider_message_id: "ses-message-1", attempts: 2, sent_at: expect.any(Date) },
    ]);
  });

  it("refuses to record a notification that does not exist", async () => {
    await expect(
      sentLog.save({ notificationId: "unknown-id", channel: "email", provider: "ses", providerMessageId: undefined, attempts: 1 }),
    ).rejects.toThrow(NotificationRepositoryError);
  });
});
