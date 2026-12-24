import { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationRow } from "../../contracts/postgres/notification-row.ts";

export function toNotification(row: NotificationRow): Notification {
  return Notification.restore({
    id: row.id,
    channel: row.channel,
    recipient: row.recipient,
    subject: row.subject ?? undefined,
    message: row.message,
    html: row.html ?? undefined,
    status: row.status,
    failureReason: row.failure_reason ?? undefined,
    createdAt: row.created_at,
    sentAt: row.sent_at ?? undefined,
  });
}
