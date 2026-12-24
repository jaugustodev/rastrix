import { describe, it, expect, vi, beforeEach, type Mock, type Mocked } from "vitest";
import { InvalidNotificationError, NotificationRepositoryError } from "../../../src/domain/notification/notification.errors.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import type { HtmlSanitizer } from "../../../src/application/contracts/notification/html-sanitizer.ts";
import type { NotificationQueue } from "../../../src/application/contracts/notification/notification-queue.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";
import { SendNotificationUseCase } from "../../../src/application/notification/send-notification.use-case.ts";

describe("SendNotificationUseCase", () => {
  let repository: Mocked<NotificationRepository>;
  let queue: { enqueue: Mock<NotificationQueue["enqueue"]> };
  let sanitizer: { sanitize: Mock<HtmlSanitizer["sanitize"]> };
  let logger: { info: Mock<Logger["info"]>; error: Mock<Logger["error"]> };
  let useCase: SendNotificationUseCase;

  const emailInput = {
    channel: "email" as const,
    recipient: "ana@example.com",
    subject: "Welcome",
    message: "Hello!",
  };

  beforeEach(() => {
    repository = {
      save: vi.fn().mockResolvedValue(undefined),
      findById: vi.fn(),
      claim: vi.fn(),
      release: vi.fn(),
      findAll: vi.fn(),
      count: vi.fn(),
    };
    queue = { enqueue: vi.fn<NotificationQueue["enqueue"]>().mockResolvedValue(undefined) };
    logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
    sanitizer = { sanitize: vi.fn<HtmlSanitizer["sanitize"]>(async (html) => html.replace("<script>", "")) };
    useCase = new SendNotificationUseCase(repository, queue, sanitizer, logger);
  });

  it("returns a pending notification with the given data", async () => {
    const notification = await useCase.execute(emailInput);

    expect(notification.channel).toBe("email");
    expect(notification.recipient).toBe("ana@example.com");
    expect(notification.status).toBe("pending");
  });

  it("saves the notification before putting it in the queue", async () => {
    let savesWhenEnqueued = 0;
    queue.enqueue.mockImplementation(async () => {
      savesWhenEnqueued = repository.save.mock.calls.length;
    });

    const notification = await useCase.execute(emailInput);

    expect(repository.save).toHaveBeenCalledWith(notification);
    expect(queue.enqueue).toHaveBeenCalledWith(notification);
    expect(savesWhenEnqueued).toBe(1);
  });

  it("still returns the pending notification when the queue fails, and logs the error", async () => {
    const error = new Error("Could not load credentials from any providers");
    queue.enqueue.mockRejectedValue(error);

    const notification = await useCase.execute(emailInput);

    expect(notification.status).toBe("pending");
    expect(repository.save).toHaveBeenCalledWith(notification);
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

    expect(repository.save).not.toHaveBeenCalled();
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("does not enqueue when saving fails", async () => {
    repository.save.mockRejectedValue(new NotificationRepositoryError("Saving failed"));

    await expect(useCase.execute(emailInput)).rejects.toThrow(NotificationRepositoryError);

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("keeps the sanitized html, not the html it received", async () => {
    const notification = await useCase.execute({ ...emailInput, html: "<p>Hi</p><script>" });

    expect(sanitizer.sanitize).toHaveBeenCalledWith("<p>Hi</p><script>");
    expect(notification.html).toBe("<p>Hi</p>");
    expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ html: "<p>Hi</p>" }));
  });

  it("does not call the sanitizer when there is no html", async () => {
    await useCase.execute(emailInput);

    expect(sanitizer.sanitize).not.toHaveBeenCalled();
  });

  it("rejects the notification when nothing is left after sanitizing", async () => {
    sanitizer.sanitize.mockResolvedValue("");

    await expect(useCase.execute({ ...emailInput, html: "<script>steal()</script>" })).rejects.toThrow(
      new InvalidNotificationError("Html must not be empty"),
    );
    expect(repository.save).not.toHaveBeenCalled();
  });
});
