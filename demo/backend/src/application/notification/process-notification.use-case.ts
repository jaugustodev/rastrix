import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";
import type { Logger } from "../../shared/logger.ts";
import type { Metrics } from "../../shared/metrics.ts";
import type { NotificationProvider } from "../contracts/notification/notification-provider.ts";
import type { NotificationProviderRegistry } from "../contracts/notification/notification-provider-registry.ts";
import type { ProcessNotification } from "../contracts/notification/process-notification.ts";

export class ProcessNotificationUseCase implements ProcessNotification {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly providers: NotificationProviderRegistry,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
  ) {}

  async execute(notificationId: string): Promise<void> {
    const notification: Notification | undefined = await this.repository.claim(notificationId);

    if (notification === undefined) {
      const existing: Notification | undefined = await this.repository.findById(notificationId);
      if (existing === undefined) {
        throw new NotificationNotFoundError(notificationId);
      }
      this.logger.info({ notificationId, status: existing.status }, "Notification already processed or claimed");
      return;
    }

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
  }
}
