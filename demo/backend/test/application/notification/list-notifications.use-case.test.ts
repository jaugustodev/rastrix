import { describe, it, expect, beforeEach } from "vitest";
import { ListNotificationsUseCase } from "../../../src/application/notification/list-notifications.use-case.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { InMemoryNotificationRepository } from "../../../src/infra/persistence/in-memory-notification.repository.ts";

describe("ListNotificationsUseCase", () => {
  let useCase: ListNotificationsUseCase;
  let email: Notification;
  let sms: Notification;

  beforeEach(async () => {
    const repository = new InMemoryNotificationRepository();
    useCase = new ListNotificationsUseCase(repository);

    email = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });
    sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });
    sms.markAsSent();

    await repository.save(email);
    await repository.save(sms);
  });

  it("returns every notification when there are no filters", async () => {
    expect(await useCase.execute({})).toEqual([email, sms]);
  });

  it("passes the filters to the repository", async () => {
    expect(await useCase.execute({ channel: "sms" })).toEqual([sms]);
    expect(await useCase.execute({ status: "pending" })).toEqual([email]);
  });

  it("returns an empty list when nothing matches", async () => {
    expect(await useCase.execute({ channel: "email", status: "sent" })).toEqual([]);
  });
});
