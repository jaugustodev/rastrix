import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider, SendResult } from "../../application/contracts/notification/notification-provider.ts";
import type { Logger } from "../../shared/logger.ts";

export class SmsProvider implements NotificationProvider {
  readonly channel: Channel = "sms";

  constructor(private readonly logger: Logger) {}

  async send(notification: Notification): Promise<SendResult> {
    this.logger.info(
      {
        notificationId: notification.id,
        to: notification.recipient,
        length: notification.message.length,
      },
      "SMS would be sent",
    );
    return { outcome: "sent", provider: "fake-sms" };
  }
}
