import type { ChatRole } from "../../chat/chat-message.entity.ts";

export interface CreateChatMessageInput {
  role: ChatRole;
  content: string;
  model?: string | undefined;
}
