import type { ChatMessage, CreateChatMessageInput } from "../../../domain/chat/chat-message.entity.ts";

export interface SendChatMessage {
  execute(input: CreateChatMessageInput[]): Promise<ChatMessage>;
}