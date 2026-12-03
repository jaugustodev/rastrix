import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../domain/notification/notification.provider.ts";
import { simulateLatency, type ProviderLogger } from "./fake-provider.utils.ts";

export class PushProvider implements NotificationProvider {
  readonly channel: Channel = "push";

  constructor(
    private readonly logger: ProviderLogger,
    private readonly maxLatencyMs = 200,
  ) {}

  async send(notification: Notification): Promise<void> {
    await simulateLatency(this.maxLatencyMs);
    this.logger.info(
      {
        notificationId: notification.id,
        deviceToken: notification.recipient,
      },
      "Push notification would be sent",
    );
  }
}
