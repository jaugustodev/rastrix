import { describe, expect, it, vi } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import { SmsProvider } from "../../../src/infra/providers/sms.provider.ts";

describe("SmsProvider", () => {
  const logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
  const provider = new SmsProvider(logger);

  it("is the provider of the sms channel", () => {
    expect(provider.channel).toBe("sms");
  });

  it("only logs the sms, without the text, and reports it as sent by the fake provider", async () => {
    const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });

    await expect(provider.send(sms)).resolves.toEqual({ outcome: "sent", provider: "fake-sms" });
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: sms.id, to: "+5511999999999", length: 17 },
      "SMS would be sent",
    );
  });
});
