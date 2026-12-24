import type { Channel, Notification } from "../../../domain/notification/notification.entity.ts";

export type SendOutcome =
  | "sent"
  | "rejected_by_provider"
  | "invalid_request"
  | "throttled"
  | "account_problem"
  | "unknown";

export interface SendResult {
  outcome: SendOutcome;
  provider: string;
  providerMessageId?: string | undefined;
  providerError?: string | undefined;
  errorMessage?: string | undefined;
}

export interface NotificationProvider {
  readonly channel: Channel;
  send(notification: Notification): Promise<SendResult>;
}
