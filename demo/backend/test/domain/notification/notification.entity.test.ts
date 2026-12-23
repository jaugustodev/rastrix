import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type {
  CreateNotificationInput,
  RestoreNotificationInput,
} from "../../../src/domain/contracts/notification/notification.ts";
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

    it("allows sms without a subject", () => {
      expect(() => Notification.create(smsInput)).not.toThrow();
    });

    it("rejects an email without a subject", () => {
      expect(() => Notification.create({ ...emailInput, subject: undefined })).toThrow(InvalidNotificationError);
      expect(() => Notification.create({ ...emailInput, subject: "   " })).toThrow("Email notifications require a subject");
      expect(() => Notification.create(smsInput)).not.toThrow();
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

    it("keeps the html of an email", () => {
      expect(Notification.create({ ...emailInput, html: "<p>Hello, Ana!</p>" }).html).toBe("<p>Hello, Ana!</p>");
    });

    it("has no html when none is given", () => {
      expect(Notification.create(emailInput).html).toBeUndefined();
    });

    it("rejects html in an sms", () => {
      expect(() => Notification.create({ ...smsInput, html: "<p>Hi</p>" })).toThrow(
        new InvalidNotificationError("Only email notifications can have html"),
      );
    });

    it("rejects an empty html", () => {
      expect(() => Notification.create({ ...emailInput, html: "   " })).toThrow(
        new InvalidNotificationError("Html must not be empty"),
      );
    });
  });

  describe("restore", () => {
    const sentInput: RestoreNotificationInput = {
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      channel: "sms",
      recipient: "+5511999999999",
      subject: undefined,
      message: "Your code is 1234",
      html: undefined,
      status: "sent",
      failureReason: undefined,
      createdAt: new Date("2025-12-31T09:00:00.000Z"),
      sentAt: new Date("2025-12-31T09:00:02.000Z"),
    };

    it("rebuilds a notification exactly as it was saved, without a new id or date", () => {
      const notification = Notification.restore(sentInput);

      expect(notification.id).toBe("7c9e6679-7425-40de-944b-e07fc1f90ae7");
      expect(notification.status).toBe("sent");
      expect(notification.createdAt).toEqual(new Date("2025-12-31T09:00:00.000Z"));
      expect(notification.sentAt).toEqual(new Date("2025-12-31T09:00:02.000Z"));
      expect(notification.failureReason).toBeUndefined();
    });

    it("keeps the state rules: a restored sent notification cannot be sent again", () => {
      const notification = Notification.restore(sentInput);

      expect(() => notification.markAsSent()).toThrow(InvalidNotificationStateError);
    });

    it("lets a restored pending notification be sent", () => {
      const notification = Notification.restore({ ...sentInput, status: "pending", sentAt: undefined });

      notification.markAsSent();

      expect(notification.status).toBe("sent");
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
});