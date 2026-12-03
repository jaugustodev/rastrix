import { describe, it, expect, beforeEach } from "vitest";
import { GetNotificationUseCase } from "../../../src/application/notification/get-notification.use-case.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError } from "../../../src/domain/notification/notification.errors.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

describe("GetNotificationUseCase", () => {
  let repository: InMemoryNotificationRepository;
  let useCase: GetNotificationUseCase;

  beforeEach(() => {
    repository = new InMemoryNotificationRepository();
    useCase = new GetNotificationUseCase(repository);
  });

  it("returns the notification with the given id", async () => {
    const notification = Notification.create({
      channel: "push",
      recipient: "device-token-abc",
      message: "Hi",
    });
    await repository.save(notification);

    expect(await useCase.execute(notification.id)).toBe(notification);
  });

  it("throws NotificationNotFoundError when the id does not exist", async () => {
    await expect(useCase.execute("unknown-id")).rejects.toThrow(NotificationNotFoundError);
    await expect(useCase.execute("unknown-id")).rejects.toThrow("Notification unknown-id not found");
  });
});
