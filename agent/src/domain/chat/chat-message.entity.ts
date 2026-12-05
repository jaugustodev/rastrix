import { InvalidChatMessageError } from "./chat.errors.ts";

export const CHAT_ROLES = ["system", "user", "assistant"] as const;

export type ChatRole = (typeof CHAT_ROLES)[number];

export interface CreateChatMessageInput {
  role: ChatRole;
  content: string;
  model?: string | undefined;
}

export class ChatMessage {
  readonly role: ChatRole;
  readonly content: string;
  readonly model: string | undefined;

  private constructor(input: CreateChatMessageInput) {
    this.role = input.role;
    this.content = input.content;
    this.model = input.model;
  }

  static create(input: CreateChatMessageInput): ChatMessage {
    if (input.content.trim() === "") {
      throw new InvalidChatMessageError("Message content is required");
    }
    if (input.model !== undefined && input.role !== "assistant") {
      throw new InvalidChatMessageError("Only assistant messages can have a model");
    }

    return new ChatMessage(input);
  }

  toJSON() {
    return {
      role: this.role,
      content: this.content,
      model: this.model,
    };
  }
}