import { describe, it, expect, vi, afterEach } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { EmailProvider } from "../../../src/infra/providers/email.provider.ts";
import { SmsProvider } from "../../../src/infra/providers/sms.provider.ts";
import { PushProvider } from "../../../src/infra/providers/push.provider.ts";
import { simulateLatency } from "../../../src/infra/providers/fake-provider.utils.ts";

function makeLogger() {
  return { info: vi.fn(), error: vi.fn() };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("EmailProvider", () => {
  it("handles the email channel", () => {
    expect(new EmailProvider(makeLogger(), 0).channel).toBe("email");
  });

  it("logs the email it would send", async () => {
    const logger = makeLogger();
    const provider = new EmailProvider(logger, 0);
    const notification = Notification.create({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });

    await provider.send(notification);

    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: notification.id, to: "ana@example.com", subject: "Welcome" },
      "Email would be sent",
    );
  });
});

describe("SmsProvider", () => {
  it("handles the sms channel", () => {
    expect(new SmsProvider(makeLogger(), 0).channel).toBe("sms");
  });

  it("logs the sms it would send", async () => {
    const logger = makeLogger();
    const provider = new SmsProvider(logger, 0);
    const notification = Notification.create({
      channel: "sms",
      recipient: "+5511999999999",
      message: "Your code is 1234",
    });

    await provider.send(notification);

    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: notification.id, to: "+5511999999999", length: 17 },
      "SMS would be sent",
    );
  });
});

describe("PushProvider", () => {
  it("handles the push channel", () => {
    expect(new PushProvider(makeLogger(), 0).channel).toBe("push");
  });

  it("logs the push notification it would send", async () => {
    const logger = makeLogger();
    const provider = new PushProvider(logger, 0);
    const notification = Notification.create({
      channel: "push",
      recipient: "device-token-abc",
      message: "You have a new message",
    });

    await provider.send(notification);

    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: notification.id, deviceToken: "device-token-abc" },
      "Push notification would be sent",
    );
  });
});

describe("simulateLatency", () => {
  it("waits a random time between 0 and the max latency", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    let finished = false;

    const promise = simulateLatency(200).then(() => {
      finished = true;
    });

    await vi.advanceTimersByTimeAsync(99);
    expect(finished).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(finished).toBe(true);

    await promise;
  });
});
