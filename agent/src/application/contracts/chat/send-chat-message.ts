import type { ChatMessage } from "../../../domain/chat/chat-message.entity.ts";
import type { CreateChatMessageInput } from "../../../domain/contracts/chat/chat-message.ts";

export interface SendChatMessage {
  execute(input: CreateChatMessageInput[]): Promise<ChatMessage>;
}
