import { describe, expect, it } from "vitest";
import type { NotificationRow } from "../../../../src/infra/contracts/postgres/notification-row.ts";
import { toNotification } from "../../../../src/infra/postgres/mappers/notification-row.mapper.ts";

const failedSmsRow: NotificationRow = {
  id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  channel: "sms",
  recipient: "+5511999999999",
  subject: null,
  message: "Your code is 1234",
  html: null,
  status: "failed",
  failure_reason: "SMS provider timed out",
  created_at: new Date("2026-01-01T10:00:00.000Z"),
  sent_at: null,
};

describe("toNotification", () => {
  it("turns a row with database column names into a Notification", () => {
    const notification = toNotification(failedSmsRow);

    expect(notification.id).toBe("7c9e6679-7425-40de-944b-e07fc1f90ae7");
    expect(notification.channel).toBe("sms");
    expect(notification.recipient).toBe("+5511999999999");
    expect(notification.message).toBe("Your code is 1234");
    expect(notification.status).toBe("failed");
    expect(notification.failureReason).toBe("SMS provider timed out");
    expect(notification.createdAt).toEqual(new Date("2026-01-01T10:00:00.000Z"));
  });

  it("turns database nulls into undefined", () => {
    const notification = toNotification({ ...failedSmsRow, status: "pending", failure_reason: null });

    expect(notification.subject).toBeUndefined();
    expect(notification.html).toBeUndefined();
    expect(notification.failureReason).toBeUndefined();
    expect(notification.sentAt).toBeUndefined();
  });

  it("keeps the subject, the html and the send date when they exist", () => {
    const notification = toNotification({
      ...failedSmsRow,
      channel: "email",
      subject: "Welcome",
      html: "<p>Welcome</p>",
      status: "sent",
      failure_reason: null,
      sent_at: new Date("2026-01-01T10:00:02.000Z"),
    });

    expect(notification.subject).toBe("Welcome");
    expect(notification.html).toBe("<p>Welcome</p>");
    expect(notification.sentAt).toEqual(new Date("2026-01-01T10:00:02.000Z"));
  });
});
