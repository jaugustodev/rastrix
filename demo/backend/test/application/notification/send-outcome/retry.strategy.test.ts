import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NotificationRepository } from "../../../../src/application/contracts/notification/notification-repository.ts";
import type { SendResult } from "../../../../src/application/contracts/notification/notification-provider.ts";
import { RetryStrategy } from "../../../../src/application/notification/send-outcome/retry.strategy.ts";
import { Notification } from "../../../../src/domain/notification/notification.entity.ts";

const throttled: SendResult = { outcome: "throttled", provider: "ses", providerError: "TooManyRequestsException" };

describe("RetryStrategy", () => {
  const repository = { release: vi.fn() };
  const whenExhausted = { handle: vi.fn() };
  let strategy: RetryStrategy;
  let email: Notification;

  beforeEach(() => {
    vi.resetAllMocks();
    repository.release.mockResolvedValue(undefined);
    whenExhausted.handle.mockResolvedValue({ retryAfterSeconds: undefined });
    strategy = new RetryStrategy(repository as unknown as NotificationRepository, whenExhausted, 60, 5);
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
  });

  it("releases the claim and asks for the message back after the delay, before the last attempt", async () => {
    const decision = await strategy.handle(email, throttled, 4);

    expect(repository.release).toHaveBeenCalledWith(email.id);
    expect(decision).toEqual({ retryAfterSeconds: 60 });
    expect(whenExhausted.handle).not.toHaveBeenCalled();
    expect(email.status).toBe("pending");
  });

  it("hands over to the exhausted strategy on the last attempt", async () => {
    const decision = await strategy.handle(email, throttled, 5);

    expect(whenExhausted.handle).toHaveBeenCalledWith(email, throttled, 5);
    expect(repository.release).not.toHaveBeenCalled();
    expect(decision).toEqual({ retryAfterSeconds: undefined });
  });

  it("also hands over when the attempt is past the maximum", async () => {
    await strategy.handle(email, throttled, 7);

    expect(whenExhausted.handle).toHaveBeenCalledWith(email, throttled, 7);
  });
});
