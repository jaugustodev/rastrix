import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../../contracts/notification/notification-repository.ts";
import type { SendResult } from "../../contracts/notification/notification-provider.ts";
import type {
  NotificationNotSentLogRepository,
  NotSentErrorType,
} from "../../contracts/notification/notification-not-sent-log-repository.ts";
import type { ProcessResult } from "../../contracts/notification/process-notification.ts";
import type { SendOutcomeStrategy } from "../../contracts/notification/send-outcome-strategy.ts";

export class GiveUpStrategy implements SendOutcomeStrategy {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly notSentLogRepository: NotificationNotSentLogRepository,
    private readonly errorType: NotSentErrorType,
  ) {}

  async handle(notification: Notification, result: SendResult, attempt: number): Promise<ProcessResult> {
    notification.markAsFailed(result.errorMessage ?? this.errorType);
    await this.repository.save(notification);
    await this.notSentLogRepository.save({
      notificationId: notification.id,
      channel: notification.channel,
      errorType: this.errorType,
      provider: result.provider,
      providerError: result.providerError,
      errorMessage: result.errorMessage,
      attempts: attempt,
    });
    return { retryAfterSeconds: undefined };
  }
}
