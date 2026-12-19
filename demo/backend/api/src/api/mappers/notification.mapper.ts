import type { Notification } from "@rastrix-demo/domain";
import type { NotificationResponse } from "../contracts/notification-response.ts";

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
