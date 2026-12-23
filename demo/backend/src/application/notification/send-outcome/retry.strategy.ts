import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationRepository } from "../../contracts/notification/notification-repository.ts";
import type { SendResult } from "../../contracts/notification/notification-provider.ts";
import type { ProcessResult } from "../../contracts/notification/process-notification.ts";
import type { SendOutcomeStrategy } from "../../contracts/notification/send-outcome-strategy.ts";

export class RetryStrategy implements SendOutcomeStrategy {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly whenExhausted: SendOutcomeStrategy,
    private readonly delaySeconds: number,
    private readonly maxAttempts: number,
  ) {}

  async handle(notification: Notification, result: SendResult, attempt: number): Promise<ProcessResult> {
    if (attempt >= this.maxAttempts) {
      return this.whenExhausted.handle(notification, result, attempt);
    }

    await this.repository.release(notification.id);
    return { retryAfterSeconds: this.delaySeconds };
  }
}
