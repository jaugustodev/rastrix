import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import type { Counter, Histogram } from "@opentelemetry/api";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError, ProviderNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import type { Metrics } from "../../../src/shared/metrics.ts";
import type { NotificationProvider } from "../../../src/application/contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../../../src/application/contracts/notification/notification-provider-registry.ts";
import { ProcessNotificationUseCase } from "../../../src/application/notification/process-notification.use-case.ts";

describe("ProcessNotificationUseCase", () => {
  let repository: InMemoryNotificationRepository;
  let emailProvider: NotificationProvider & { send: ReturnType<typeof vi.fn> };
  let registry: NotificationProviderRegistry & { get: ReturnType<typeof vi.fn> };
  let metrics: Metrics & {
    notificationsProcessed: { add: Mock<Counter["add"]> };
    notificationProviderDuration: { record: Mock<Histogram["record"]> };
  };
  let logger: { info: Mock<Logger["info"]>; error: Mock<Logger["error"]> };
  let useCase: ProcessNotificationUseCase;
  let email: Notification;

  beforeEach(async () => {
    repository = new InMemoryNotificationRepository();
    emailProvider = { channel: "email", send: vi.fn().mockResolvedValue(undefined) };
    registry = { get: vi.fn().mockReturnValue(emailProvider) };
    metrics = {
      notificationsProcessed: { add: vi.fn<Counter["add"]>() },
      notificationProviderDuration: { record: vi.fn<Histogram["record"]>() },
    };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    useCase = new ProcessNotificationUseCase(repository, registry, metrics, logger);

    email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });
    await repository.save(email);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("asks the registry for the provider of the notification channel", async () => {
    await useCase.execute(email.id);

    expect(registry.get).toHaveBeenCalledWith("email");
  });

  it("sends through the provider and saves the notification as sent", async () => {
    await useCase.execute(email.id);

    expect(emailProvider.send).toHaveBeenCalledWith(email);
    const saved = await repository.findById(email.id);
    expect(saved?.status).toBe("sent");
    expect(saved?.sentAt).toBeInstanceOf(Date);
  });

  it("saves the notification as failed when the provider throws, and logs the error", async () => {
    const error = new Error("Provider unavailable");
    emailProvider.send.mockRejectedValue(error);

    await useCase.execute(email.id);

    const saved = await repository.findById(email.id);
    expect(saved?.status).toBe("failed");
    expect(saved?.failureReason).toBe("Provider unavailable");
    expect(logger.error).toHaveBeenCalledWith(
      { err: error, notificationId: email.id, channel: "email" },
      "Notification send failed",
    );
  });

  it("uses a generic reason when the provider throws something that is not an Error", async () => {
    emailProvider.send.mockRejectedValue("boom");

    await useCase.execute(email.id);

    expect((await repository.findById(email.id))?.failureReason).toBe("Unknown provider error");
  });

  it("throws NotificationNotFoundError when the id does not exist, and sends nothing", async () => {
    await expect(useCase.execute("unknown-id")).rejects.toThrow(NotificationNotFoundError);

    expect(emailProvider.send).not.toHaveBeenCalled();
  });

  it("skips a notification that was already processed, so a repeated message does not send twice", async () => {
    email.markAsSent();
    await repository.save(email);

    await useCase.execute(email.id);

    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: email.id, status: "sent" },
      "Notification already processed",
    );
  });

  it("lets ProviderNotFoundError propagate and leaves the notification pending", async () => {
    registry.get.mockImplementation(() => {
      throw new ProviderNotFoundError("email");
    });

    await expect(useCase.execute(email.id)).rejects.toThrow(ProviderNotFoundError);

    expect((await repository.findById(email.id))?.status).toBe("pending");
  });

  describe("metrics", () => {
    it("counts the notification with its channel and status", async () => {
      await useCase.execute(email.id);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "sent" });
    });

    it("counts failed notifications too", async () => {
      emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

      await useCase.execute(email.id);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "failed" });
    });

    it("records how long the provider took, in milliseconds", async () => {
      vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1250);

      await useCase.execute(email.id);

      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(250, {
        channel: "email",
        status: "sent",
      });
    });

    it("records nothing when the notification was already processed", async () => {
      email.markAsSent();
      await repository.save(email);

      await useCase.execute(email.id);

      expect(metrics.notificationsProcessed.add).not.toHaveBeenCalled();
      expect(metrics.notificationProviderDuration.record).not.toHaveBeenCalled();
    });
  });
});
