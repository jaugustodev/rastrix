import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import type { Counter, Histogram } from "@opentelemetry/api";
import type { Logger } from "../../../src/shared/logger.ts";
import type { Metrics } from "../../../src/shared/metrics.ts";
import { SendNotificationUseCase } from "../../../src/application/notification/send-notification.use-case.ts";
import {
  InvalidNotificationError,
  ProviderNotFoundError,
} from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationProvider } from "../../../src/application/contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../../../src/application/contracts/notification/notification-provider-registry.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

describe("SendNotificationUseCase", () => {
  let repository: InMemoryNotificationRepository;
  let emailProvider: NotificationProvider & { send: ReturnType<typeof vi.fn> };
  let registry: NotificationProviderRegistry & { get: ReturnType<typeof vi.fn> };
  let metrics: Metrics & {
    notificationsProcessed: { add: Mock<Counter["add"]> };
    notificationProviderDuration: { record: Mock<Histogram["record"]> };
  };
  let logger: { info: Mock<Logger["info"]>; error: Mock<Logger["error"]> };
  let useCase: SendNotificationUseCase;

  const emailInput = {
    channel: "email" as const,
    recipient: "ana@example.com",
    subject: "Welcome",
    message: "Hello!",
  };

  beforeEach(() => {
    repository = new InMemoryNotificationRepository();
    emailProvider = { channel: "email", send: vi.fn().mockResolvedValue(undefined) };
    registry = { get: vi.fn().mockReturnValue(emailProvider) };
    metrics = {
      notificationsProcessed: { add: vi.fn<Counter["add"]>() },
      notificationProviderDuration: { record: vi.fn<Histogram["record"]>() },
    };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    useCase = new SendNotificationUseCase(repository, registry, metrics, logger);
  });

  it("asks the registry for the provider of the notification channel", async () => {
    await useCase.execute(emailInput);

    expect(registry.get).toHaveBeenCalledWith("email");
  });

  it("sends through the provider and marks the notification as sent", async () => {
    const notification = await useCase.execute(emailInput);

    expect(emailProvider.send).toHaveBeenCalledWith(notification);
    expect(notification.status).toBe("sent");
    expect(notification.sentAt).toBeInstanceOf(Date);
  });

  it("saves the sent notification", async () => {
    const notification = await useCase.execute(emailInput);

    expect(await repository.findById(notification.id)).toBe(notification);
  });

  it("marks the notification as failed when the provider throws", async () => {
    emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

    const notification = await useCase.execute(emailInput);

    expect(notification.status).toBe("failed");
    expect(notification.failureReason).toBe("Provider unavailable");
    expect(notification.sentAt).toBeUndefined();
  });

  it("saves the failed notification too", async () => {
    emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

    const notification = await useCase.execute(emailInput);

    expect(await repository.findById(notification.id)).toBe(notification);
  });

  it("uses a generic reason when the provider throws something that is not an Error", async () => {
    emailProvider.send.mockRejectedValue("boom");

    const notification = await useCase.execute(emailInput);

    expect(notification.failureReason).toBe("Unknown provider error");
  });

  it("rejects invalid input without calling the provider or saving", async () => {
    await expect(useCase.execute({ ...emailInput, subject: undefined })).rejects.toThrow(
      InvalidNotificationError,
    );

    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(await repository.findAll({})).toEqual([]);
  });

  it("lets ProviderNotFoundError propagate and saves nothing", async () => {
    registry.get.mockImplementation(() => {
      throw new ProviderNotFoundError("sms");
    });

    await expect(
      useCase.execute({ channel: "sms", recipient: "+5511999999999", message: "Hi" }),
    ).rejects.toThrow(ProviderNotFoundError);

    expect(await repository.findAll({})).toEqual([]);
  });

  describe("logs", () => {
    it("logs an error with the notification id and channel when the provider fails", async () => {
      const error = new Error("Provider unavailable");
      emailProvider.send.mockRejectedValue(error);

      const notification = await useCase.execute(emailInput);

      expect(logger.error).toHaveBeenCalledWith(
        { err: error, notificationId: notification.id, channel: "email" },
        "Notification send failed",
      );
    });

    it("does not log an error when the notification is sent", async () => {
      await useCase.execute(emailInput);

      expect(logger.error).not.toHaveBeenCalled();
    });
  });

  describe("metrics", () => {
    it("counts the notification with its channel and status", async () => {
      await useCase.execute(emailInput);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "sent" });
    });

    it("counts failed notifications too", async () => {
      emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

      await useCase.execute(emailInput);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "failed" });
    });

    it("records how long the provider took, in milliseconds", async () => {
      vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1250);

      await useCase.execute(emailInput);

      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(250, {
        channel: "email",
        status: "sent",
      });
      vi.restoreAllMocks();
    });

    it("records nothing when the input is invalid", async () => {
      await expect(useCase.execute({ ...emailInput, subject: undefined })).rejects.toThrow(
        InvalidNotificationError,
      );

      expect(metrics.notificationsProcessed.add).not.toHaveBeenCalled();
      expect(metrics.notificationProviderDuration.record).not.toHaveBeenCalled();
    });
  });
});
