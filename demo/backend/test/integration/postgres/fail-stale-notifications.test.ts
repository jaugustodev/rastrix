import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { PostgresNotificationRepository } from "../../../src/infra/postgres/repository/notification/notification.repository.ts";
import { createTestDatabase } from "./test-database.ts";

function makeEmail(): Notification {
  return Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
}

describe("fail_stale_notifications (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresNotificationRepository;

  beforeAll(async () => {
    pool = new Pool({ connectionString: await createTestDatabase("stale") });
    repository = new PostgresNotificationRepository(pool);
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE notifications");
  });

  afterAll(async () => {
    await pool.end();
  });

  async function saveCreatedMinutesAgo(notification: Notification, minutes: number): Promise<void> {
    await repository.save(notification);
    await pool.query("UPDATE notifications SET created_at = now() - make_interval(mins => $2) WHERE id = $1", [
      notification.id,
      minutes,
    ]);
  }

  async function failStale(): Promise<void> {
    await pool.query("CALL fail_stale_notifications()");
  }

  it("marks a notification pending for more than 10 minutes as failed", async () => {
    const email = makeEmail();
    await saveCreatedMinutesAgo(email, 11);

    await failStale();

    const stored = await repository.findById(email.id);
    expect(stored?.status).toBe("failed");
    expect(stored?.failureReason).toBe("Not processed in time");
  });

  it("leaves a notification pending for less than 10 minutes alone, because it can still be retried", async () => {
    const email = makeEmail();
    await saveCreatedMinutesAgo(email, 9);

    await failStale();

    expect((await repository.findById(email.id))?.status).toBe("pending");
  });

  it("leaves an old notification alone while a worker holds its claim", async () => {
    const email = makeEmail();
    await saveCreatedMinutesAgo(email, 11);
    await repository.claim(email.id);

    await failStale();

    expect((await repository.findById(email.id))?.status).toBe("pending");
  });

  it("marks an old notification as failed when its claim is older than 30 seconds", async () => {
    const email = makeEmail();
    await saveCreatedMinutesAgo(email, 11);
    await repository.claim(email.id);
    await pool.query("UPDATE notifications SET claimed_at = now() - interval '31 seconds' WHERE id = $1", [email.id]);

    await failStale();

    expect((await repository.findById(email.id))?.status).toBe("failed");
  });

  it("does not touch a notification that was already sent", async () => {
    const email = makeEmail();
    email.markAsSent();
    await saveCreatedMinutesAgo(email, 11);

    await failStale();

    const stored = await repository.findById(email.id);
    expect(stored?.status).toBe("sent");
    expect(stored?.failureReason).toBeUndefined();
  });
});
