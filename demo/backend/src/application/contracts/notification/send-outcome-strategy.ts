import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { SendOutcome, SendResult } from "./notification-provider.ts";
import type { ProcessResult } from "./process-notification.ts";

export interface SendOutcomeStrategy {
  handle(notification: Notification, result: SendResult, attempt: number): Promise<ProcessResult>;
}

export type SendOutcomeStrategies = Record<SendOutcome, SendOutcomeStrategy>;
