import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { Channel, Notification, NotificationStatus } from "../../domain/notification/notification.entity.ts";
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

    const startedAt = performance.now();

    try {
      const provider: NotificationProvider = this.providers.get(notification.channel);
      await provider.send(notification);
    } catch (error) {
      this.#recordMetrics(notification.channel, "failed", startedAt);
      this.logger.error(
        { err: error, notificationId: notification.id, channel: notification.channel },
        "Notification send failed",
      );
      await this.repository.release(notification.id);
      throw error;
    }

    notification.markAsSent();
    this.#recordMetrics(notification.channel, notification.status, startedAt);
    await this.repository.save(notification);
  }

  #recordMetrics(channel: Channel, status: NotificationStatus, startedAt: number): void {
    const labels = { channel, status };
    this.metrics.notificationProviderDuration.record(performance.now() - startedAt, labels);
    this.metrics.notificationsProcessed.add(1, labels);
  }
}
