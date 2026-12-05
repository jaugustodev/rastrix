import { z } from "zod";
import { CHAT_ROLES } from "../../domain/chat/chat-message.entity.ts";

export const sendChatMessageSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(CHAT_ROLES),
        content: z.string().trim().min(1).max(10_000),
      }),
    )
    .min(1)
    .max(50),
});