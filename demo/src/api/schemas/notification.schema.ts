import { z } from "zod";

const message = z.string().trim().min(1).max(1000);

export const sendNotificationSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    recipient: z.email(),
    subject: z.string().trim().min(1).max(200),
    message,
  }),
  z.object({
    channel: z.literal("sms"),
    recipient: z.e164(),
    message,
  }),
  z.object({
    channel: z.literal("push"),
    recipient: z.string().trim().min(1),
    message,
  }),
]);

export const listNotificationsQuerySchema = z.object({
  channel: z.enum(["email", "sms", "push"]).optional(),
  status: z.enum(["pending", "sent", "failed"]).optional(),
});
