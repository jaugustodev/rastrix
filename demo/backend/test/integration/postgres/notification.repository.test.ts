import { Pool } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { PostgresNotificationRepository } from "../../../src/infra/postgres/repository/notification/notification.repository.ts";
import { createTestDatabase } from "./test-database.ts";

function makeEmail(createdAt: string): Notification {
  vi.setSystemTime(new Date(createdAt));
  return Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
}

function makeSms(createdAt: string): Notification {
  vi.setSystemTime(new Date(createdAt));
  return Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });
}

function fields(notification: Notification | undefined) {
  return notification === undefined
    ? undefined
    : {
        id: notification.id,
        channel: notification.channel,
        recipient: notification.recipient,
        subject: notification.subject,
        message: notification.message,
        html: notification.html,
        status: notification.status,
        failureReason: notification.failureReason,
        createdAt: notification.createdAt,
        sentAt: notification.sentAt,
      };
}

describe("PostgresNotificationRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresNotificationRepository;

  beforeAll(async () => {
    pool = new Pool({ connectionString: await createTestDatabase("repository") });
    repository = new PostgresNotificationRepository(pool);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await pool.query("TRUNCATE notifications CASCADE");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe("save and findById", () => {
    it("finds a saved notification by id, with every field as it was", async () => {
      const email = makeEmail("2026-01-01T10:00:00.000Z");

      await repository.save(email);

      expect(fields(await repository.findById(email.id))).toEqual(fields(email));
    });

    it("returns undefined when the id does not exist", async () => {
      expect(await repository.findById("unknown-id")).toBeUndefined();
    });

    it("updates an existing notification instead of duplicating it", async () => {
      const sms = makeSms("2026-01-01T10:00:00.000Z");
      await repository.save(sms);

      vi.setSystemTime(new Date("2026-01-01T10:00:02.000Z"));
      sms.markAsSent();
      await repository.save(sms);

      expect(await repository.count()).toBe(1);
      expect(fields(await repository.findById(sms.id))).toMatchObject({
        status: "sent",
        sentAt: new Date("2026-01-01T10:00:02.000Z"),
      });
    });

    it("keeps the failure reason of a failed notification", async () => {
      const sms = makeSms("2026-01-01T10:00:00.000Z");
      sms.markAsFailed("SMS provider timed out");

      await repository.save(sms);

      expect(fields(await repository.findById(sms.id))).toMatchObject({
        status: "failed",
        failureReason: "SMS provider timed out",
        sentAt: undefined,
      });
    });
  });

  describe("claim", () => {
    it("claims a pending notification only once", async () => {
      const email = makeEmail("2026-01-01T10:00:00.000Z");
      await repository.save(email);

      expect(fields(await repository.claim(email.id))).toEqual(fields(email));
      expect(await repository.claim(email.id)).toBeUndefined();
    });

    it("lets only one of ten workers claim the same notification at the same time", async () => {
      const email = makeEmail("2026-01-01T10:00:00.000Z");
      await repository.save(email);

      const results = await Promise.all(Array.from({ length: 10 }, () => repository.claim(email.id)));

      expect(results.filter((result) => result !== undefined)).toHaveLength(1);
    });

    it("does not claim a notification that was already sent", async () => {
      const sms = makeSms("2026-01-01T10:00:00.000Z");
      sms.markAsSent();
      await repository.save(sms);

      expect(await repository.claim(sms.id)).toBeUndefined();
    });

    it("returns undefined when the id does not exist", async () => {
      expect(await repository.claim("unknown-id")).toBeUndefined();
    });

    it("claims again when the previous claim is older than 30 seconds", async () => {
      const email = makeEmail("2026-01-01T10:00:00.000Z");
      await repository.save(email);
      await repository.claim(email.id);
      await pool.query("UPDATE notifications SET claimed_at = now() - interval '31 seconds' WHERE id = $1", [
        email.id,
      ]);

      expect(fields(await repository.claim(email.id))).toEqual(fields(email));
    });
  });

  describe("release", () => {
    it("lets the notification be claimed again right away", async () => {
      const email = makeEmail("2026-01-01T10:00:00.000Z");
      await repository.save(email);
      await repository.claim(email.id);

      await repository.release(email.id);

      expect(fields(await repository.claim(email.id))).toEqual(fields(email));
    });

    it("does nothing when the id does not exist", async () => {
      await expect(repository.release("unknown-id")).resolves.toBeUndefined();
    });
  });

  describe("findAll", () => {
    let email: Notification;
    let sentSms: Notification;
    let failedSms: Notification;

    beforeEach(async () => {
      email = makeEmail("2026-01-01T10:00:00.000Z");
      sentSms = makeSms("2026-01-01T10:01:00.000Z");
      sentSms.markAsSent();
      failedSms = makeSms("2026-01-01T10:02:00.000Z");
      failedSms.markAsFailed("Provider unavailable");

      await repository.save(failedSms);
      await repository.save(email);
      await repository.save(sentSms);
    });

    it("returns every notification, oldest first, when there are no filters", async () => {
      expect((await repository.findAll({})).map(fields)).toEqual([email, sentSms, failedSms].map(fields));
    });

    it("filters by channel", async () => {
      expect((await repository.findAll({ channel: "sms" })).map(({ id }) => id)).toEqual([sentSms.id, failedSms.id]);
    });

    it("filters by status", async () => {
      expect((await repository.findAll({ status: "pending" })).map(({ id }) => id)).toEqual([email.id]);
    });

    it("combines channel and status filters", async () => {
      expect((await repository.findAll({ channel: "sms", status: "failed" })).map(({ id }) => id)).toEqual([
        failedSms.id,
      ]);
    });

    it("returns an empty list when nothing matches", async () => {
      expect(await repository.findAll({ channel: "email", status: "sent" })).toEqual([]);
    });
  });

  describe("count", () => {
    it("returns 0 when nothing was saved", async () => {
      expect(await repository.count()).toBe(0);
    });

    it("returns how many notifications are stored", async () => {
      await repository.save(makeEmail("2026-01-01T10:00:00.000Z"));
      await repository.save(makeSms("2026-01-01T10:01:00.000Z"));

      expect(await repository.count()).toBe(2);
    });
  });

  it("saves and reads back the html of an email", async () => {
    vi.setSystemTime(new Date("2026-01-01T10:00:00.000Z"));
    const email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      html: "<p>Hello!</p>",
    });

    await repository.save(email);

    expect((await repository.findById(email.id))?.html).toBe("<p>Hello!</p>");
  });
});
