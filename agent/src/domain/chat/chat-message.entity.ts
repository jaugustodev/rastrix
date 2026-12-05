import { InvalidChatMessageError } from "./chat.errors.ts";

export const CHAT_ROLES = ["system", "user", "assistant"] as const;

export type ChatRole = (typeof CHAT_ROLES)[number];

export interface CreateChatMessageInput {
  role: ChatRole;
  content: string;
}

export class ChatMessage {
  readonly role: ChatRole;
  readonly content: string;

  private constructor(input: CreateChatMessageInput) {
    this.role = input.role;
    this.content = input.content;
  }

  static create(input: CreateChatMessageInput): ChatMessage {
    if (input.content.trim() === "") {
      throw new InvalidChatMessageError("Message content is required");
    }

    return new ChatMessage(input);
  }

  toJSON() {
    return {
      role: this.role,
      content: this.content,
    };
  }
}
