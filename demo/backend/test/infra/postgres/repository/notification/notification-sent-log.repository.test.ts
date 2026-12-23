import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationRepositoryError } from "../../../../../src/domain/notification/notification.errors.ts";
import { PostgresNotificationSentLogRepository } from "../../../../../src/infra/postgres/repository/notification/notification-sent-log.repository.ts";

describe("PostgresNotificationSentLogRepository", () => {
  const query = vi.fn();
  const repository = new PostgresNotificationSentLogRepository({ query } as unknown as Pool);

  beforeEach(() => {
    vi.resetAllMocks();
    query.mockResolvedValue({ rows: [] });
  });

  it("calls record_notification_sent with every field in order", async () => {
    await repository.save({
      notificationId: "n-1",
      channel: "email",
      provider: "ses",
      providerMessageId: "ses-message-1",
      attempts: 2,
    });

    expect(query).toHaveBeenCalledWith("CALL record_notification_sent($1, $2, $3, $4, $5)", [
      "n-1",
      "email",
      "ses",
      "ses-message-1",
      2,
    ]);
  });

  it("sends null when there is no provider message id", async () => {
    await repository.save({ notificationId: "n-1", channel: "sms", provider: "fake-sms", providerMessageId: undefined, attempts: 1 });

    expect(query.mock.calls[0]?.[1]).toEqual(["n-1", "sms", "fake-sms", null, 1]);
  });

  it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    query.mockRejectedValue(failure);

    await expect(
      repository.save({ notificationId: "n-1", channel: "email", provider: "ses", providerMessageId: undefined, attempts: 1 }),
    ).rejects.toThrow(new NotificationRepositoryError("Recording the send of notification n-1 failed", { cause: failure }));
  });
});
