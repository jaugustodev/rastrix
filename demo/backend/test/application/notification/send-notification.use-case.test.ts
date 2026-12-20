import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { InvalidNotificationError, NotificationRepositoryError } from "../../../src/domain/notification/notification.errors.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import type { NotificationQueue } from "../../../src/application/contracts/notification/notification-queue.ts";
import { SendNotificationUseCase } from "../../../src/application/notification/send-notification.use-case.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

describe("SendNotificationUseCase", () => {
  let repository: InMemoryNotificationRepository;
  let queue: { enqueue: Mock<NotificationQueue["enqueue"]> };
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
    queue = { enqueue: vi.fn<NotificationQueue["enqueue"]>().mockResolvedValue(undefined) };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    useCase = new SendNotificationUseCase(repository, queue, logger);
  });

  it("returns a pending notification with the given data", async () => {
    const notification = await useCase.execute(emailInput);

    expect(notification.channel).toBe("email");
    expect(notification.recipient).toBe("ana@example.com");
    expect(notification.status).toBe("pending");
  });

  it("saves the notification before putting it in the queue", async () => {
    let savedWhenEnqueued: Notification | undefined;
    queue.enqueue.mockImplementation(async (notification) => {
      savedWhenEnqueued = await repository.findById(notification.id);
    });

    const notification = await useCase.execute(emailInput);

    expect(queue.enqueue).toHaveBeenCalledWith(notification);
    expect(savedWhenEnqueued).toBe(notification);
  });

  it("still returns the pending notification when the queue fails, and logs the error", async () => {
    const error = new Error("Could not load credentials from any providers");
    queue.enqueue.mockRejectedValue(error);

    const notification = await useCase.execute(emailInput);

    expect(notification.status).toBe("pending");
    expect(await repository.findById(notification.id)).toBe(notification);
    expect(logger.error).toHaveBeenCalledWith(
      { err: error, notificationId: notification.id, channel: "email" },
      "Notification enqueue failed",
    );
  });

  it("does not log an error when the notification is enqueued", async () => {
    await useCase.execute(emailInput);

    expect(logger.error).not.toHaveBeenCalled();
  });

  it("rejects invalid input without saving or enqueuing", async () => {
    await expect(useCase.execute({ ...emailInput, subject: undefined })).rejects.toThrow(
      InvalidNotificationError,
    );

    expect(await repository.findAll({})).toEqual([]);
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("does not enqueue when saving fails", async () => {
    vi.spyOn(repository, "save").mockRejectedValue(new NotificationRepositoryError("Saving failed"));

    await expect(useCase.execute(emailInput)).rejects.toThrow(NotificationRepositoryError);

    expect(queue.enqueue).not.toHaveBeenCalled();
  });
});
