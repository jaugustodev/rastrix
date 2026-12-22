import { describe, it, expect, vi, beforeEach, type Mocked } from "vitest";
import { ListNotificationsUseCase } from "../../../src/application/notification/list-notifications.use-case.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";

describe("ListNotificationsUseCase", () => {
  let repository: Mocked<NotificationRepository>;
  let useCase: ListNotificationsUseCase;
  let email: Notification;
  let sms: Notification;

  beforeEach(() => {
    email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });
    sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });

    repository = {
      save: vi.fn(),
      findById: vi.fn(),
      claim: vi.fn(),
      release: vi.fn(),
      findAll: vi.fn().mockResolvedValue([email, sms]),
      count: vi.fn(),
    };
    useCase = new ListNotificationsUseCase(repository);
  });

  it("returns every notification when there are no filters", async () => {
    expect(await useCase.execute({})).toEqual([email, sms]);
    expect(repository.findAll).toHaveBeenCalledWith({});
  });

  it("passes the filters to the repository", async () => {
    repository.findAll.mockResolvedValue([sms]);

    expect(await useCase.execute({ channel: "sms", status: "pending" })).toEqual([sms]);
    expect(repository.findAll).toHaveBeenCalledWith({ channel: "sms", status: "pending" });
  });

  it("returns an empty list when nothing matches", async () => {
    repository.findAll.mockResolvedValue([]);

    expect(await useCase.execute({ channel: "email", status: "sent" })).toEqual([]);
  });
});
