import { describe, it, expect, vi, beforeEach } from "vitest";
import { SendNotificationUseCase } from "../../../src/application/notification/send-notification.use-case.ts";
import {
  InvalidNotificationError,
  ProviderNotFoundError,
} from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationProvider } from "../../../src/domain/notification/notification.provider.ts";
import type { NotificationProviderRegistry } from "../../../src/domain/notification/notification-provider.registry.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

describe("SendNotificationUseCase", () => {
  let repository: InMemoryNotificationRepository;
  let emailProvider: NotificationProvider & { send: ReturnType<typeof vi.fn> };
  let registry: NotificationProviderRegistry & { get: ReturnType<typeof vi.fn> };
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
    useCase = new SendNotificationUseCase(repository, registry);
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
});
