import { describe, it, expect, vi, beforeEach, afterEach, type Mock, type Mocked } from "vitest";
import type { Counter, Histogram } from "@opentelemetry/api";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError, ProviderNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";
import type {
  NotificationProvider,
  SendOutcome,
  SendResult,
} from "../../../src/application/contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../../../src/application/contracts/notification/notification-provider-registry.ts";
import type { SendOutcomeStrategy } from "../../../src/application/contracts/notification/send-outcome-strategy.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import type { Metrics } from "../../../src/shared/metrics.ts";
import { ProcessNotificationUseCase } from "../../../src/application/notification/process-notification.use-case.ts";

const sent: SendResult = { outcome: "sent", provider: "ses", providerMessageId: "ses-message-1" };

function makeStrategy() {
  return { handle: vi.fn<SendOutcomeStrategy["handle"]>().mockResolvedValue({ retryAfterSeconds: undefined }) };
}

describe("ProcessNotificationUseCase", () => {
  let repository: Mocked<NotificationRepository>;
  let emailProvider: { channel: "email"; send: Mock<NotificationProvider["send"]> };
  let registry: { get: Mock<NotificationProviderRegistry["get"]> };
  let strategies: Record<SendOutcome, ReturnType<typeof makeStrategy>>;
  let metrics: Metrics & {
    notificationsProcessed: { add: Mock<Counter["add"]> };
    notificationProviderDuration: { record: Mock<Histogram["record"]> };
  };
  let logger: { info: Mock<Logger["info"]>; error: Mock<Logger["error"]> };
  let useCase: ProcessNotificationUseCase;
  let email: Notification;

  beforeEach(() => {
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
    repository = {
      save: vi.fn().mockResolvedValue(undefined),
      findById: vi.fn().mockResolvedValue(email),
      claim: vi.fn().mockResolvedValue(email),
      release: vi.fn().mockResolvedValue(undefined),
      findAll: vi.fn(),
      count: vi.fn(),
    };
    emailProvider = { channel: "email", send: vi.fn<NotificationProvider["send"]>().mockResolvedValue(sent) };
    registry = { get: vi.fn<NotificationProviderRegistry["get"]>().mockReturnValue(emailProvider) };
    strategies = {
      sent: makeStrategy(),
      rejected_by_provider: makeStrategy(),
      invalid_request: makeStrategy(),
      throttled: makeStrategy(),
      account_problem: makeStrategy(),
      unknown: makeStrategy(),
    };
    metrics = {
      notificationsProcessed: { add: vi.fn<Counter["add"]>() },
      notificationProviderDuration: { record: vi.fn<Histogram["record"]>() },
    };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    useCase = new ProcessNotificationUseCase(repository, registry, strategies, metrics, logger);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("claims the notification and sends it through the provider of its channel", async () => {
    await useCase.execute(email.id, 1);

    expect(repository.claim).toHaveBeenCalledWith(email.id);
    expect(registry.get).toHaveBeenCalledWith("email");
    expect(emailProvider.send).toHaveBeenCalledWith(email);
  });

  it("hands a sent result to the sent strategy, with the attempt number, and logs no error", async () => {
    await useCase.execute(email.id, 2);

    expect(strategies.sent.handle).toHaveBeenCalledWith(email, sent, 2);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it.each(["rejected_by_provider", "invalid_request", "throttled", "account_problem", "unknown"] as const)(
    "hands a %s result to its own strategy and logs why the send failed",
    async (outcome) => {
      const result: SendResult = { outcome, provider: "ses", providerError: "SomeError", errorMessage: "Something failed" };
      emailProvider.send.mockResolvedValue(result);

      await useCase.execute(email.id, 3);

      expect(strategies[outcome].handle).toHaveBeenCalledWith(email, result, 3);
      expect(strategies.sent.handle).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith(
        { notificationId: email.id, channel: "email", outcome, providerError: "SomeError", attempt: 3 },
        "Notification send failed",
      );
    },
  );

  it("returns what the strategy decided, so the consumer knows whether to retry", async () => {
    emailProvider.send.mockResolvedValue({ outcome: "unknown", provider: "ses" });
    strategies.unknown.handle.mockResolvedValue({ retryAfterSeconds: 30 });

    await expect(useCase.execute(email.id, 1)).resolves.toEqual({ retryAfterSeconds: 30 });
  });

  it("throws NotificationNotFoundError when the id does not exist, and sends nothing", async () => {
    repository.claim.mockResolvedValue(undefined);
    repository.findById.mockResolvedValue(undefined);

    await expect(useCase.execute("unknown-id", 1)).rejects.toThrow(NotificationNotFoundError);

    expect(emailProvider.send).not.toHaveBeenCalled();
  });

  it("skips a notification that was already processed or claimed, and lets the message be deleted", async () => {
    repository.claim.mockResolvedValue(undefined);

    await expect(useCase.execute(email.id, 1)).resolves.toEqual({ retryAfterSeconds: undefined });

    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: email.id, status: "pending" },
      "Notification already processed or claimed",
    );
  });

  it("releases the claim, logs and rethrows when the provider throws, without calling any strategy", async () => {
    const error = new Error("Provider unavailable");
    emailProvider.send.mockRejectedValue(error);

    await expect(useCase.execute(email.id, 1)).rejects.toBe(error);

    expect(repository.release).toHaveBeenCalledWith(email.id);
    expect(logger.error).toHaveBeenCalledWith(
      { err: error, notificationId: email.id, channel: "email" },
      "Notification send failed",
    );
    expect(Object.values(strategies).some((strategy) => strategy.handle.mock.calls.length > 0)).toBe(false);
  });

  it("releases the claim and rethrows when there is no provider for the channel", async () => {
    registry.get.mockImplementation(() => {
      throw new ProviderNotFoundError("email");
    });

    await expect(useCase.execute(email.id, 1)).rejects.toThrow(ProviderNotFoundError);

    expect(repository.release).toHaveBeenCalledWith(email.id);
    expect(email.status).toBe("pending");
  });

  describe("metrics", () => {
    it("counts a sent notification as sent", async () => {
      await useCase.execute(email.id, 1);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledOnce();
      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", result: "sent" });
    });

    it("counts a failed send as retry when the strategy asks for another attempt", async () => {
      emailProvider.send.mockResolvedValue({ outcome: "throttled", provider: "ses" });
      strategies.throttled.handle.mockResolvedValue({ retryAfterSeconds: 30 });

      await useCase.execute(email.id, 1);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", result: "retry" });
    });

    it("counts a failed send as gave_up when the strategy stops trying", async () => {
      emailProvider.send.mockResolvedValue({ outcome: "invalid_request", provider: "ses" });

      await useCase.execute(email.id, 1);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", result: "gave_up" });
    });

    it("counts a provider that throws as error", async () => {
      emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

      await expect(useCase.execute(email.id, 1)).rejects.toThrow();

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", result: "error" });
    });

    it("records how long the provider took, in milliseconds", async () => {
      vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1250);

      await useCase.execute(email.id, 1);

      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(250, { channel: "email", status: "sent" });
    });

    it("records the provider duration as failed when the send did not go through", async () => {
      vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1100);
      emailProvider.send.mockResolvedValue({ outcome: "throttled", provider: "ses" });

      await useCase.execute(email.id, 1);

      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(100, { channel: "email", status: "failed" });
    });

    it("records nothing when the notification was already processed or claimed", async () => {
      repository.claim.mockResolvedValue(undefined);

      await useCase.execute(email.id, 1);

      expect(metrics.notificationsProcessed.add).not.toHaveBeenCalled();
      expect(metrics.notificationProviderDuration.record).not.toHaveBeenCalled();
    });
  });
});
