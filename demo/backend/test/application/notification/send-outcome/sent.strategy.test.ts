import { describe, expect, it, vi } from "vitest";
import type { NotificationRepository } from "../../../../src/application/contracts/notification/notification-repository.ts";
import { SentStrategy } from "../../../../src/application/notification/send-outcome/sent.strategy.ts";
import { Notification } from "../../../../src/domain/notification/notification.entity.ts";

describe("SentStrategy", () => {
  it("marks the notification as sent, saves it, records the send and lets the message be deleted", async () => {
    const repository = { save: vi.fn().mockResolvedValue(undefined) };
    const sentLogRepository = { save: vi.fn().mockResolvedValue(undefined) };
    const strategy = new SentStrategy(repository as unknown as NotificationRepository, sentLogRepository);
    const email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });

    const decision = await strategy.handle(email, { outcome: "sent", provider: "ses", providerMessageId: "ses-message-1" }, 2);

    expect(email.status).toBe("sent");
    expect(repository.save).toHaveBeenCalledWith(email);
    expect(sentLogRepository.save).toHaveBeenCalledWith({
      notificationId: email.id,
      channel: "email",
      provider: "ses",
      providerMessageId: "ses-message-1",
      attempts: 2,
    });
    expect(decision).toEqual({ retryAfterSeconds: undefined });
  });
});
