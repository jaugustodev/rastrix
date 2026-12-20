import { describe, it, expect, beforeEach } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

function makeEmail(recipient = "ana@example.com"): Notification {
  return Notification.create({
    channel: "email",
    recipient,
    subject: "Welcome",
    message: "Hello!",
  });
}

function makeSms(recipient = "+5511999999999"): Notification {
  return Notification.create({
    channel: "sms",
    recipient,
    message: "Your code is 1234",
  });
}

describe("InMemoryNotificationRepository", () => {
  let repository: NotificationRepository;

  beforeEach(() => {
    repository = new InMemoryNotificationRepository();
  });

  describe("save and findById", () => {
    it("finds a saved notification by id", async () => {
      const notification = makeEmail();

      await repository.save(notification);

      expect(await repository.findById(notification.id)).toBe(notification);
    });

    it("returns undefined when the id does not exist", async () => {
      expect(await repository.findById("unknown-id")).toBeUndefined();
    });

    it("updates an existing notification instead of duplicating it", async () => {
      const notification = makeEmail();
      await repository.save(notification);

      notification.markAsSent();
      await repository.save(notification);

      const all = await repository.findAll({});
      expect(all).toHaveLength(1);
      expect(all[0]?.status).toBe("sent");
    });
  });

  describe("findAll", () => {
    let email: Notification;
    let sentSms: Notification;
    let failedSms: Notification;

    beforeEach(async () => {
      email = makeEmail();
      sentSms = makeSms();
      sentSms.markAsSent();
      failedSms = makeSms("+5511888888888");
      failedSms.markAsFailed("Provider unavailable");

      await repository.save(email);
      await repository.save(sentSms);
      await repository.save(failedSms);
    });

    it("returns every notification in insertion order when there are no filters", async () => {
      expect(await repository.findAll({})).toEqual([email, sentSms, failedSms]);
    });

    it("filters by channel", async () => {
      expect(await repository.findAll({ channel: "sms" })).toEqual([sentSms, failedSms]);
    });

    it("filters by status", async () => {
      expect(await repository.findAll({ status: "pending" })).toEqual([email]);
    });

    it("combines channel and status filters", async () => {
      expect(await repository.findAll({ channel: "sms", status: "failed" })).toEqual([failedSms]);
    });

    it("returns an empty list when nothing matches", async () => {
      expect(await repository.findAll({ channel: "email", status: "sent" })).toEqual([]);
    });

    it("returns a new array so callers cannot change the stored data", async () => {
      const result = await repository.findAll({});
      result.pop();

      expect(await repository.findAll({})).toHaveLength(3);
    });
  });

  describe("count", () => {
    it("returns 0 when nothing was saved", async () => {
      expect(await repository.count()).toBe(0);
    });

    it("returns how many notifications are stored", async () => {
      await repository.save(makeEmail());
      await repository.save(makeSms());

      expect(await repository.count()).toBe(2);
    });

    it("does not count an updated notification twice", async () => {
      const notification = makeEmail();
      await repository.save(notification);

      notification.markAsSent();
      await repository.save(notification);

      expect(await repository.count()).toBe(1);
    });

    it("never goes above the max size", async () => {
      const smallRepository = new InMemoryNotificationRepository(2);

      await smallRepository.save(makeEmail("first@example.com"));
      await smallRepository.save(makeEmail("second@example.com"));
      await smallRepository.save(makeEmail("third@example.com"));

      expect(await smallRepository.count()).toBe(2);
    });
  });

  describe("max size", () => {
    it("removes the oldest notification when the limit is reached", async () => {
      const smallRepository = new InMemoryNotificationRepository(2);
      const first = makeEmail("first@example.com");
      const second = makeEmail("second@example.com");
      const third = makeEmail("third@example.com");

      await smallRepository.save(first);
      await smallRepository.save(second);
      await smallRepository.save(third);

      expect(await smallRepository.findById(first.id)).toBeUndefined();
      expect(await smallRepository.findAll({})).toEqual([second, third]);
    });

    it("does not remove anything when updating an existing notification at the limit", async () => {
      const smallRepository = new InMemoryNotificationRepository(2);
      const first = makeEmail("first@example.com");
      const second = makeEmail("second@example.com");
      await smallRepository.save(first);
      await smallRepository.save(second);

      first.markAsSent();
      await smallRepository.save(first);

      expect(await smallRepository.findAll({})).toEqual([first, second]);
    });
  });
});