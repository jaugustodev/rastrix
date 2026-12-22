import { describe, it, expect, vi, beforeEach, afterEach, type Mock, type Mocked } from "vitest";
import type { Counter, Histogram } from "@opentelemetry/api";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError, ProviderNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import type { Metrics } from "../../../src/shared/metrics.ts";
import type { NotificationProvider } from "../../../src/application/contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../../../src/application/contracts/notification/notification-provider-registry.ts";
import { ProcessNotificationUseCase } from "../../../src/application/notification/process-notification.use-case.ts";

describe("ProcessNotificationUseCase", () => {
  let repository: Mocked<NotificationRepository>;
  let emailProvider: NotificationProvider & { send: ReturnType<typeof vi.fn> };
  let registry: NotificationProviderRegistry & { get: ReturnType<typeof vi.fn> };
  let metrics: Metrics & {
    notificationsProcessed: { add: Mock<Counter["add"]> };
    notificationProviderDuration: { record: Mock<Histogram["record"]> };
  };
  let logger: { info: Mock<Logger["info"]>; error: Mock<Logger["error"]> };
  let useCase: ProcessNotificationUseCase;
  let email: Notification;

  beforeEach(() => {
    email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });
    repository = {
      save: vi.fn().mockResolvedValue(undefined),
      findById: vi.fn().mockResolvedValue(email),
      claim: vi.fn().mockResolvedValue(email),
      release: vi.fn().mockResolvedValue(undefined),
      findAll: vi.fn(),
      count: vi.fn(),
    };
    emailProvider = { channel: "email", send: vi.fn().mockResolvedValue(undefined) };
    registry = { get: vi.fn().mockReturnValue(emailProvider) };
    metrics = {
      notificationsProcessed: { add: vi.fn<Counter["add"]>() },
      notificationProviderDuration: { record: vi.fn<Histogram["record"]>() },
    };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    useCase = new ProcessNotificationUseCase(repository, registry, metrics, logger);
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
    expect(repository.save).toHaveBeenCalledWith(email);
    expect(email.status).toBe("sent");
    expect(email.sentAt).toBeInstanceOf(Date);
  });

  it("rethrows when the provider throws, so the message stays in the queue and SQS delivers it again", async () => {
    const error = new Error("Provider unavailable");
    emailProvider.send.mockRejectedValue(error);

    await expect(useCase.execute(email.id)).rejects.toBe(error);

    expect(email.status).toBe("pending");
    expect(repository.save).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      { err: error, notificationId: email.id, channel: "email" },
      "Notification send failed",
    );
  });

  it("releases the claim when the provider throws, so the next delivery can claim it again", async () => {
    emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

    await expect(useCase.execute(email.id)).rejects.toThrow("Provider unavailable");

    expect(repository.release).toHaveBeenCalledWith(email.id);
  });

  it("does not release the claim when the notification is sent", async () => {
    await useCase.execute(email.id);

    expect(repository.release).not.toHaveBeenCalled();
  });

  it("claims the notification before sending it", async () => {
    await useCase.execute(email.id);

    expect(repository.claim).toHaveBeenCalledWith(email.id);
    expect(repository.claim.mock.invocationCallOrder[0]).toBeLessThan(emailProvider.send.mock.invocationCallOrder[0]);
  });

  it("throws NotificationNotFoundError when the id does not exist, and sends nothing", async () => {
    repository.claim.mockResolvedValue(undefined);
    repository.findById.mockResolvedValue(undefined);

    await expect(useCase.execute("unknown-id")).rejects.toThrow(NotificationNotFoundError);

    expect(emailProvider.send).not.toHaveBeenCalled();
  });

  it("skips a notification that was already processed, so a repeated message does not send twice", async () => {
    email.markAsSent();
    repository.claim.mockResolvedValue(undefined);

    await useCase.execute(email.id);

    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: email.id, status: "sent" },
      "Notification already processed or claimed",
    );
  });

  it("skips a notification another worker claimed, so two workers do not send it twice", async () => {
    repository.claim.mockResolvedValue(undefined);

    await useCase.execute(email.id);

    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(repository.save).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: email.id, status: "pending" },
      "Notification already processed or claimed",
    );
  });

  it("lets ProviderNotFoundError propagate, releases the claim and leaves the notification pending", async () => {
    registry.get.mockImplementation(() => {
      throw new ProviderNotFoundError("email");
    });

    await expect(useCase.execute(email.id)).rejects.toThrow(ProviderNotFoundError);

    expect(email.status).toBe("pending");
    expect(repository.release).toHaveBeenCalledWith(email.id);
    expect(repository.save).not.toHaveBeenCalled();
  });

  describe("metrics", () => {
    it("counts the notification with its channel and status", async () => {
      await useCase.execute(email.id);

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "sent" });
    });

    it("counts each failed attempt as failed", async () => {
      emailProvider.send.mockRejectedValue(new Error("Provider unavailable"));

      await expect(useCase.execute(email.id)).rejects.toThrow("Provider unavailable");

      expect(metrics.notificationsProcessed.add).toHaveBeenCalledWith(1, { channel: "email", status: "failed" });
      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(expect.any(Number), {
        channel: "email",
        status: "failed",
      });
    });

    it("records how long the provider took, in milliseconds", async () => {
      vi.spyOn(performance, "now").mockReturnValueOnce(1000).mockReturnValueOnce(1250);

      await useCase.execute(email.id);

      expect(metrics.notificationProviderDuration.record).toHaveBeenCalledWith(250, {
        channel: "email",
        status: "sent",
      });
    });

    it("records nothing when the notification was already processed or claimed", async () => {
      repository.claim.mockResolvedValue(undefined);

      await useCase.execute(email.id);

      expect(metrics.notificationsProcessed.add).not.toHaveBeenCalled();
      expect(metrics.notificationProviderDuration.record).not.toHaveBeenCalled();
    });
  });
});
