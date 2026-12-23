import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";
import type { Logger } from "../../shared/logger.ts";
import type { Metrics } from "../../shared/metrics.ts";
import type { NotificationProviderRegistry } from "../contracts/notification/notification-provider-registry.ts";
import type { SendResult } from "../contracts/notification/notification-provider.ts";
import type { ProcessNotification, ProcessResult } from "../contracts/notification/process-notification.ts";
import type { SendOutcomeStrategies } from "../contracts/notification/send-outcome-strategy.ts";

export class ProcessNotificationUseCase implements ProcessNotification {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly providers: NotificationProviderRegistry,
    private readonly strategies: SendOutcomeStrategies,
    private readonly metrics: Metrics,
    private readonly logger: Logger,
  ) {}

  async execute(notificationId: string, attempt: number): Promise<ProcessResult> {
    const notification: Notification | undefined = await this.repository.claim(notificationId);

    if (notification === undefined) {
      const existing: Notification | undefined = await this.repository.findById(notificationId);

      if (existing === undefined) {
        throw new NotificationNotFoundError(notificationId);
      }

      this.logger.info({ notificationId, status: existing.status }, "Notification already processed or claimed");
      return { retryAfterSeconds: undefined };
    }

    const startedAt = performance.now();
    let result: SendResult;

    try {
      result = await this.providers.get(notification.channel).send(notification);
    } catch (error) {
      this.#recordMetrics(notification.channel, "failed", startedAt);
      this.logger.error(
        { err: error, notificationId: notification.id, channel: notification.channel },
        "Notification send failed",
      );
      await this.repository.release(notification.id);
      throw error;
    }

    this.#recordMetrics(notification.channel, result.outcome === "sent" ? "sent" : "failed", startedAt);

    if (result.outcome !== "sent") {
      this.logger.error(
        {
          notificationId: notification.id,
          channel: notification.channel,
          outcome: result.outcome,
          providerError: result.providerError,
          attempt,
        },
        "Notification send failed",
      );
    }

    return this.strategies[result.outcome].handle(notification, result, attempt);
  }

  #recordMetrics(channel: Channel, status: "sent" | "failed", startedAt: number): void {
    const labels = { channel, status };
    this.metrics.notificationProviderDuration.record(performance.now() - startedAt, labels);
    this.metrics.notificationsProcessed.add(1, labels);
  }
}
