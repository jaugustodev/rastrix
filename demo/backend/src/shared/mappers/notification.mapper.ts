import type {
  Channel,
  Notification,
  NotificationStatus,
} from "../../domain/notification/notification.entity.ts";

export interface NotificationResponse {
  id: string;
  channel: Channel;
  recipient: string;
  subject: string | undefined;
  message: string;
  status: NotificationStatus;
  failureReason: string | undefined;
  createdAt: string;
  sentAt: string | undefined;
}

export function toNotificationResponse(notification: Notification): NotificationResponse {
  return {
    id: notification.id,
    channel: notification.channel,
    recipient: notification.recipient,
    subject: notification.subject,
    message: notification.message,
    status: notification.status,
    failureReason: notification.failureReason,
    createdAt: notification.createdAt.toISOString(),
    sentAt: notification.sentAt?.toISOString(),
  };
}
