import type { ChatMessage } from "../../domain/chat/chat-message.entity.ts";
import type { ChatMessageResponse } from "../contracts/chat-message-response.ts";

export function toChatMessageResponse(message: ChatMessage): ChatMessageResponse {
  return {
    role: message.role,
    content: message.content,
    model: message.model,
  };
}
