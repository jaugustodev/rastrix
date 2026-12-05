import { z } from "zod";

export const sendChatMessageSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(10_000),
      }),
    )
    .min(1)
    .max(50),
});