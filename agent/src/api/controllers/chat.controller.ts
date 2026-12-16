import type { Request, Response } from "express";
import { z } from "zod";
import type { SendChatMessage } from "../../application/chat/interfaces/send-chat-message.ts";
import type { ChatMessage } from "../../domain/chat/chat-message.entity.ts";
import { toChatMessageResponse } from "../mappers/chat-message.mapper.ts";
import { sendChatMessageSchema } from "../schemas/chat.schema.ts";

export class ChatController {
  constructor(private readonly sendChatMessageUseCase: SendChatMessage) {}

  send = async (req: Request, res: Response): Promise<void> => {
    const result = sendChatMessageSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const answer: ChatMessage = await this.sendChatMessageUseCase.execute(result.data.messages);
    res.json(toChatMessageResponse(answer));
  };
}