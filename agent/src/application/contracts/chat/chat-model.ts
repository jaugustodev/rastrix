import type { ChatMessage } from "../../../domain/chat/chat-message.entity.ts";

export interface ChatModel {
  complete(messages: ChatMessage[]): Promise<ChatMessage>;
}
