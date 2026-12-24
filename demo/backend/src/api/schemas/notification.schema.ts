import { z } from "zod";
import { CHANNELS, NOTIFICATION_STATUSES } from "../../domain/notification/notification.entity.ts";

const message = z.string().trim().min(1).max(1000);
const HTML_MAX_BYTES = 28_000_000;

export const sendNotificationSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    recipient: z.email(),
    subject: z.string().trim().min(1).max(200),
    message,
    html: z
      .string()
      .trim()
      .min(1)
      .refine((html) => Buffer.byteLength(html) <= HTML_MAX_BYTES, { error: "Html must be at most 28 MB" })
      .optional(),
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
