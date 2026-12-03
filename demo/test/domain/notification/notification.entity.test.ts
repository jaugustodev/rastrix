import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { CreateNotificationInput } from "../../../src/domain/notification/notification.entity.ts";
import {
  InvalidNotificationError,
  InvalidNotificationStateError,
} from "../../../src/domain/notification/notification.errors.ts";

const emailInput: CreateNotificationInput = {
  channel: "email",
  recipient: "ana@example.com",
  subject: "Welcome",
  message: "Hello, Ana!",
};

const smsInput: CreateNotificationInput = {
  channel: "sms",
  recipient: "+5511999999999",
  message: "Your code is 1234",
};

describe("Notification", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T10:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("create", () => {
    it("creates a pending notification with the given data", () => {
      const notification = Notification.create(emailInput);

      expect(notification.channel).toBe("email");
      expect(notification.recipient).toBe("ana@example.com");
      expect(notification.subject).toBe("Welcome");
      expect(notification.message).toBe("Hello, Ana!");
      expect(notification.status).toBe("pending");
      expect(notification.createdAt).toEqual(new Date("2026-01-01T10:00:00.000Z"));
      expect(notification.sentAt).toBeUndefined();
      expect(notification.failureReason).toBeUndefined();
    });

    it("generates a different id for each notification", () => {
      const first = Notification.create(smsInput);
      const second = Notification.create(smsInput);

      expect(first.id).not.toBe(second.id);
    });

    it("allows sms and push without a subject", () => {
      expect(() => Notification.create(smsInput)).not.toThrow();
      expect(() => Notification.create({ channel: "push", recipient: "device-token", message: "Hi" })).not.toThrow();
    });

    it("rejects an email without a subject", () => {
      expect(() => Notification.create({ ...emailInput, subject: undefined })).toThrow(InvalidNotificationError);
      expect(() => Notification.create({ ...emailInput, subject: "   " })).toThrow("Email notifications require a subject");
      expect(() => Notification.create(smsInput)).not.toThrow();
      expect(() => Notification.create({ channel: "push", recipient: "device-token", message: "Hi" })).not.toThrow();
    });

    it("rejects an email without a subject", () => {
      expect(() => Notification.create({ ...emailInput, subject: undefined })).toThrow(InvalidNotificationError);
      expect(() => Notification.create({ ...emailInput, subject: "   " })).toThrow("Email notifications require a subject");
    });

    it("rejects an empty recipient", () => {
      expect(() => Notification.create({ ...smsInput, recipient: "" })).toThrow("Recipient is required");
    });

    it("rejects an empty message", () => {
      expect(() => Notification.create({ ...smsInput, message: "  " })).toThrow("Message is required");
    });
  });

  describe("markAsSent", () => {
    it("changes the status to sent and records when it was sent", () => {
      const notification = Notification.create(smsInput);
      vi.setSystemTime(new Date("2026-01-01T10:00:05.000Z"));

      notification.markAsSent();

      expect(notification.status).toBe("sent");
      expect(notification.sentAt).toEqual(new Date("2026-01-01T10:00:05.000Z"));
      expect(notification.failureReason).toBeUndefined();
    });

    it("cannot be sent twice", () => {
      const notification = Notification.create(smsInput);
      notification.markAsSent();

      expect(() => notification.markAsSent()).toThrow(InvalidNotificationStateError);
    });
  });

  describe("markAsFailed", () => {
    it("changes the status to failed and keeps the reason", () => {
      const notification = Notification.create(smsInput);

      notification.markAsFailed("provider down");

      expect(notification.status).toBe("failed");
      expect(notification.failureReason).toBe("provider down");
      expect(notification.sentAt).toBeUndefined();
    });

    it("cannot fail a notification that was already sent", () => {
      const notification = Notification.create(smsInput);
      notification.markAsSent();

      expect(() => notification.markAsFailed("provider down")).toThrow("is already sent");
    });
  });

  describe("toJSON", () => {
    it("exposes the private state and omits empty fields", () => {
      const notification = Notification.create(smsInput);
      notification.markAsFailed("provider down");

      const json = JSON.parse(JSON.stringify(notification));

      expect(json).toEqual({
        id: notification.id,
        channel: "sms",
        recipient: "+5511999999999",
        message: "Your code is 1234",
        status: "failed",
        failureReason: "provider down",
        createdAt: "2026-01-01T10:00:00.000Z",
      });
    });
  });
});