import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../../contracts/notification/notification-repository.ts";
import type { SendResult } from "../../contracts/notification/notification-provider.ts";
import type { NotificationSentLogRepository } from "../../contracts/notification/notification-sent-log-repository.ts";
import type { ProcessResult } from "../../contracts/notification/process-notification.ts";
import type { SendOutcomeStrategy } from "../../contracts/notification/send-outcome-strategy.ts";

export class SentStrategy implements SendOutcomeStrategy {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly sentLogRepository: NotificationSentLogRepository,
  ) {}

  async handle(notification: Notification, result: SendResult, attempt: number): Promise<ProcessResult> {
    notification.markAsSent();
    await this.repository.save(notification);
    await this.sentLogRepository.save({
      notificationId: notification.id,
      channel: notification.channel,
      provider: result.provider,
      providerMessageId: result.providerMessageId,
      attempts: attempt,
    });
    return { retryAfterSeconds: undefined };
  }
}
