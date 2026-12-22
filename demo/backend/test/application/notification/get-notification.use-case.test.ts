import { describe, it, expect, vi, beforeEach, type Mocked } from "vitest";
import { GetNotificationUseCase } from "../../../src/application/notification/get-notification.use-case.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";

describe("GetNotificationUseCase", () => {
  let repository: Mocked<NotificationRepository>;
  let useCase: GetNotificationUseCase;

  beforeEach(() => {
    repository = {
      save: vi.fn(),
      findById: vi.fn().mockResolvedValue(undefined),
      claim: vi.fn(),
      release: vi.fn(),
      findAll: vi.fn(),
      count: vi.fn(),
    };
    useCase = new GetNotificationUseCase(repository);
  });

  it("returns the notification with the given id", async () => {
    const notification = Notification.create({
      channel: "sms",
      recipient: "+5511999999999",
      message: "Hi",
    });
    repository.findById.mockResolvedValue(notification);

    expect(await useCase.execute(notification.id)).toBe(notification);
    expect(repository.findById).toHaveBeenCalledWith(notification.id);
  });

  it("throws NotificationNotFoundError when the id does not exist", async () => {
    await expect(useCase.execute("unknown-id")).rejects.toThrow(NotificationNotFoundError);
    await expect(useCase.execute("unknown-id")).rejects.toThrow("Notification unknown-id not found");
  });
});
