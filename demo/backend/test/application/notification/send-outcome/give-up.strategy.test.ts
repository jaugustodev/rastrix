import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationRepository } from "../../../../src/application/contracts/notification/notification-repository.ts";
import { GiveUpStrategy } from "../../../../src/application/notification/send-outcome/give-up.strategy.ts";
import { Notification } from "../../../../src/domain/notification/notification.entity.ts";

describe("GiveUpStrategy", () => {
  const repository = { save: vi.fn() };
  const notSentLogRepository = { save: vi.fn() };
  let email: Notification;

  beforeEach(() => {
    vi.resetAllMocks();
    repository.save.mockResolvedValue(undefined);
    notSentLogRepository.save.mockResolvedValue(undefined);
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
  });

  function makeStrategy(errorType: "rejected_by_provider" | "retries_exhausted") {
    return new GiveUpStrategy(repository as unknown as NotificationRepository, notSentLogRepository, errorType);
  }

  it("marks the notification as failed, saves it, records why it was not sent and lets the message be deleted", async () => {
    const decision = await makeStrategy("rejected_by_provider").handle(
      email,
      { outcome: "rejected_by_provider", provider: "ses", providerError: "MessageRejected", errorMessage: "Email address is not verified." },
      1,
    );

    expect(email.status).toBe("failed");
    expect(email.failureReason).toBe("Email address is not verified.");
    expect(repository.save).toHaveBeenCalledWith(email);
    expect(notSentLogRepository.save).toHaveBeenCalledWith({
      notificationId: email.id,
      channel: "email",
      errorType: "rejected_by_provider",
      provider: "ses",
      providerError: "MessageRejected",
      errorMessage: "Email address is not verified.",
      attempts: 1,
    });
    expect(decision).toEqual({ retryAfterSeconds: undefined });
  });

  it("uses the error type as the failure reason when the provider gave no message", async () => {
    await makeStrategy("retries_exhausted").handle(email, { outcome: "throttled", provider: "ses" }, 5);

    expect(email.failureReason).toBe("retries_exhausted");
    expect(notSentLogRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ errorType: "retries_exhausted", providerError: undefined, errorMessage: undefined, attempts: 5 }),
    );
  });
});
