import type { ChatRole } from "../../domain/chat/chat-message.entity.ts";

export interface ChatMessageResponse {
  role: ChatRole;
  content: string;
  model: string | undefined;
}
