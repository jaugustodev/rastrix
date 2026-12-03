import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../domain/notification/notification.provider.ts";
import { simulateLatency, type ProviderLogger } from "./fake-provider.utils.ts";

export class SmsProvider implements NotificationProvider {
  readonly channel: Channel = "sms";

  constructor(
    private readonly logger: ProviderLogger,
    private readonly maxLatencyMs = 200,
  ) {}

  async send(notification: Notification): Promise<void> {
    await simulateLatency(this.maxLatencyMs);
    this.logger.info(
      {
        notificationId: notification.id,
        to: notification.recipient,
        length: notification.message.length,
      },
      "SMS would be sent",
    );
  }
}
