import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationRepositoryError } from "../../../../../src/domain/notification/notification.errors.ts";
import { PostgresNotificationNotSentLogRepository } from "../../../../../src/infra/postgres/repository/notification/notification-not-sent-log.repository.ts";

describe("PostgresNotificationNotSentLogRepository", () => {
  const query = vi.fn();
  const repository = new PostgresNotificationNotSentLogRepository({ query } as unknown as Pool);

  beforeEach(() => {
    vi.resetAllMocks();
    query.mockResolvedValue({ rows: [] });
  });

  it("calls record_notification_not_sent with every field in order", async () => {
    await repository.save({
      notificationId: "n-1",
      channel: "email",
      errorType: "rejected_by_provider",
      provider: "ses",
      providerError: "MessageRejected",
      errorMessage: "Email address is not verified.",
      attempts: 1,
    });

    expect(query).toHaveBeenCalledWith("CALL record_notification_not_sent($1, $2, $3, $4, $5, $6, $7)", [
      "n-1",
      "email",
      "rejected_by_provider",
      "ses",
      "MessageRejected",
      "Email address is not verified.",
      1,
    ]);
  });

  it("sends null for the provider error and message when there are none", async () => {
    await repository.save({
      notificationId: "n-1",
      channel: "email",
      errorType: "retries_exhausted",
      provider: "ses",
      providerError: undefined,
      errorMessage: undefined,
      attempts: 5,
    });

    expect(query.mock.calls[0]?.[1]).toEqual(["n-1", "email", "retries_exhausted", "ses", null, null, 5]);
  });

  it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    query.mockRejectedValue(failure);

    await expect(
      repository.save({
        notificationId: "n-1",
        channel: "email",
        errorType: "invalid_request",
        provider: "ses",
        providerError: undefined,
        errorMessage: undefined,
        attempts: 1,
      }),
    ).rejects.toThrow(new NotificationRepositoryError("Recording the failure of notification n-1 failed", { cause: failure }));
  });
});
