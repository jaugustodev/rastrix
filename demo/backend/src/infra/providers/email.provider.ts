import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../application/contracts/notification/notification-provider.ts";
import type { Logger } from "../../shared/logger.ts";
import { simulateLatency } from "./fake-provider.utils.ts";

export class EmailProvider implements NotificationProvider {
  readonly channel: Channel = "email";

  constructor(
    private readonly logger: Logger,
    private readonly maxLatencyMs = 200,
  ) {}

  async send(notification: Notification): Promise<void> {
    await simulateLatency(this.maxLatencyMs);
    this.logger.info(
      {
        notificationId: notification.id,
        to: notification.recipient,
        subject: notification.subject,
      },
      "Email would be sent",
    );
  }
}
