import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { NotSentErrorType } from "../../../src/application/contracts/notification/notification-not-sent-log-repository.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationRepositoryError } from "../../../src/domain/notification/notification.errors.ts";
import { PostgresNotificationRepository } from "../../../src/infra/postgres/repository/notification/notification.repository.ts";
import { PostgresNotificationNotSentLogRepository } from "../../../src/infra/postgres/repository/notification/notification-not-sent-log.repository.ts";
import { createTestDatabase } from "./test-database.ts";

describe("PostgresNotificationNotSentLogRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresNotificationRepository;
  let notSentLog: PostgresNotificationNotSentLogRepository;
  let email: Notification;

  beforeAll(async () => {
    pool = new Pool({ connectionString: await createTestDatabase("not_sent_log") });
    repository = new PostgresNotificationRepository(pool);
    notSentLog = new PostgresNotificationNotSentLogRepository(pool);
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE notifications CASCADE");
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
    await repository.save(email);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("records a notification that was not sent, with the description of its error type", async () => {
    await notSentLog.save({
      notificationId: email.id,
      channel: "email",
      errorType: "rejected_by_provider",
      provider: "ses",
      providerError: "MessageRejected",
      errorMessage: "Email address is not verified.",
      attempts: 1,
    });

    const { rows } = await pool.query(
      `SELECT log.provider, log.provider_error, log.error_message, log.attempts, type.description
       FROM notification_not_send_log log
       JOIN notification_error_types type ON type.code = log.error_type
       WHERE log.notification_id = $1`,
      [email.id],
    );
    expect(rows).toEqual([
      {
        provider: "ses",
        provider_error: "MessageRejected",
        error_message: "Email address is not verified.",
        attempts: 1,
        description: expect.stringContaining("Retrying does not help"),
      },
    ]);
  });

  it.each(["rejected_by_provider", "invalid_request", "retries_exhausted", "not_processed_in_time"] as const)(
    "accepts the error type %s, because it is in the lookup table",
    async (errorType) => {
      await expect(
        notSentLog.save({
          notificationId: email.id,
          channel: "email",
          errorType,
          provider: "ses",
          providerError: undefined,
          errorMessage: undefined,
          attempts: 1,
        }),
      ).resolves.toBeUndefined();
    },
  );

  it("refuses an error type that is not in the lookup table", async () => {
    await expect(
      notSentLog.save({
        notificationId: email.id,
        channel: "email",
        errorType: "made_up" as NotSentErrorType,
        provider: "ses",
        providerError: undefined,
        errorMessage: undefined,
        attempts: 1,
      }),
    ).rejects.toThrow(NotificationRepositoryError);
  });
});
