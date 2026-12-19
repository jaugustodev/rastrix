import { Notification } from "../../domain/notification/notification.entity.ts";
import type { CreateNotificationInput } from "../../domain/contracts/notification/notification.ts";
import type { Logger } from "../../shared/logger.ts";
import type { Metrics } from "../../shared/metrics.ts";
import type { NotificationProvider } from "../contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../contracts/notification/notification-provider-registry.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";
import type { SendNotification } from "../contracts/notification/send-notification.ts";

export class SendNotificationUseCase implements SendNotification {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly providers: NotificationProviderRegistry,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
  ) {}

  async execute(input: CreateNotificationInput): Promise<Notification> {
    const notification: Notification = Notification.create(input);
    const provider: NotificationProvider = this.providers.get(notification.channel);
    const startedAt = performance.now();

    try {
      await provider.send(notification);
      notification.markAsSent();
    } catch (error) {
      notification.markAsFailed(error instanceof Error ? error.message : "Unknown provider error");
      this.logger.error(
        { err: error, notificationId: notification.id, channel: notification.channel },
        "Notification send failed",
      );
    }

    const labels = { channel: notification.channel, status: notification.status };
    this.metrics.notificationProviderDuration.record(performance.now() - startedAt, labels);
    this.metrics.notificationsProcessed.add(1, labels);

    await this.repository.save(notification);
    return notification;
  }
}
