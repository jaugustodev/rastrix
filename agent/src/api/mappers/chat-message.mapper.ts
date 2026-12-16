import type { ChatMessage, ChatRole } from "../../domain/chat/chat-message.entity.ts";

export interface ChatMessageResponse {
  role: ChatRole;
  content: string;
  model: string | undefined;
}

export function toChatMessageResponse(message: ChatMessage): ChatMessageResponse {
  return {
    role: message.role,
    content: message.content,
    model: message.model,
  };
}
