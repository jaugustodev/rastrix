import { ChatMessage } from "../../domain/chat/chat-message.entity.ts";
import type { CreateChatMessageInput } from "../../domain/chat/chat-message.entity.ts";
import type { ChatModel } from "../../domain/chat/chat-model.ts";
import { InvalidChatMessageError } from "../../domain/chat/chat.errors.ts";
import type { SendChatMessage } from "./chat.use-cases.ts";

export class SendChatMessageUseCase implements SendChatMessage {
  constructor(
    private readonly chatModel: ChatModel,
    private readonly systemPrompt: string,
  ) {}

  async execute(input: CreateChatMessageInput[]): Promise<ChatMessage> {
    const messages: ChatMessage[] = input.map((message) => ChatMessage.create(message));

    const lastMessage: ChatMessage | undefined = messages.at(-1);
    if (lastMessage === undefined || lastMessage.role !== "user") {
      throw new InvalidChatMessageError("The last message must be from the user");
    }

    const systemMessage: ChatMessage = ChatMessage.create({ role: "system", content: this.systemPrompt });
    return this.chatModel.complete([systemMessage, ...messages]);
  }
}