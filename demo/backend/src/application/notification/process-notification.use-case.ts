import { NotificationNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../contracts/notification/notification-repository.ts";
import type { Logger } from "../../shared/logger.ts";
import type { Metrics, ProcessedAs } from "../../shared/metrics.ts";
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
      return this.#skip(notificationId);
    }

    const { id, channel } = notification;
    const result: SendResult = await this.#send(notification);

    if (result.outcome !== "sent") {
      this.logger.error(
        { notificationId: id, channel, outcome: result.outcome, providerError: result.providerError, attempt },
        "Notification send failed",
      );
    }

    const processResult: ProcessResult = await this.strategies[result.outcome].handle(notification, result, attempt);
    const processedAs: ProcessedAs =
      result.outcome === "sent" ? "sent" : processResult.retryAfterSeconds === undefined ? "gave_up" : "retry";

    this.metrics.notificationsProcessed.add(1, { channel, result: processedAs });
    return processResult;
  }

  async #skip(notificationId: string): Promise<ProcessResult> {
    const existing: Notification | undefined = await this.repository.findById(notificationId);

    if (existing === undefined) {
      throw new NotificationNotFoundError(notificationId);
    }

    this.logger.info({ notificationId, status: existing.status }, "Notification already processed or claimed");
    return { retryAfterSeconds: undefined };
  }

  async #send(notification: Notification): Promise<SendResult> {
    const { id, channel } = notification;
    const startedAt = performance.now();

    try {
      const result: SendResult = await this.providers.get(channel).send(notification);
      const status = result.outcome === "sent" ? "sent" : "failed";
      this.metrics.notificationProviderDuration.record(performance.now() - startedAt, { channel, status });
      return result;
    } catch (error) {
      this.metrics.notificationProviderDuration.record(performance.now() - startedAt, { channel, status: "failed" });
      this.metrics.notificationsProcessed.add(1, { channel, result: "error" });
      this.logger.error({ err: error, notificationId: id, channel }, "Notification send failed");
      await this.repository.release(id);
      throw error;
    }
  }
}
