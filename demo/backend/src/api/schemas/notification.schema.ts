import { z } from "zod";
import { CHANNELS, NOTIFICATION_STATUSES } from "../../domain/notification/notification.entity.ts";

const message = z.string().trim().min(1).max(1000);

export const sendNotificationSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    recipient: z.email(),
    subject: z.string().trim().min(1).max(200),
    message,
    html: z.string().trim().min(1).max(100_000).optional(),
  }),
  z.object({
    channel: z.literal("sms"),
    recipient: z.e164(),
    message,
  }),
]);

export const listNotificationsQuerySchema = z.object({
  channel: z.enum(CHANNELS).optional(),
  status: z.enum(NOTIFICATION_STATUSES).optional(),
});
