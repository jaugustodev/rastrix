import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toNotificationResponse } from "../../../src/shared/mappers/notification.mapper.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";

function makeEmailNotification(): Notification {
  return Notification.create({
    channel: "email",
    recipient: "ana@example.com",
    subject: "Welcome",
    message: "Hello!",
  });
}

describe("toNotificationResponse", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T10:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("maps a pending notification", () => {
    const notification = makeEmailNotification();

    expect(toNotificationResponse(notification)).toEqual({
      id: notification.id,
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      status: "pending",
      failureReason: undefined,
      createdAt: "2026-01-01T10:00:00.000Z",
      sentAt: undefined,
    });
  });

  it("maps a sent notification with the date it was sent", () => {
    const notification = makeEmailNotification();
    vi.setSystemTime(new Date("2026-01-01T10:00:05.000Z"));
    notification.markAsSent();

    const response = toNotificationResponse(notification);

    expect(response.status).toBe("sent");
    expect(response.sentAt).toBe("2026-01-01T10:00:05.000Z");
    expect(response.failureReason).toBeUndefined();
  });

  it("maps a failed notification with the failure reason", () => {
    const notification = makeEmailNotification();
    notification.markAsFailed("Provider unavailable");

    const response = toNotificationResponse(notification);

    expect(response.status).toBe("failed");
    expect(response.failureReason).toBe("Provider unavailable");
    expect(response.sentAt).toBeUndefined();
  });

  it("leaves the subject undefined for a notification that is not an email", () => {
    const notification = Notification.create({
      channel: "sms",
      recipient: "+5511999999999",
      message: "Your code is 1234",
    });

    expect(toNotificationResponse(notification).subject).toBeUndefined();
  });
});
