import type { ChatMessage } from "./chat-message.entity.ts";

export interface ChatModel {
  complete(messages: ChatMessage[]): Promise<ChatMessage>;
}