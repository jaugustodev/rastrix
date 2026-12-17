import { ChatMessage } from "../../domain/chat/chat-message.entity.ts";
import type { CreateChatMessageInput } from "../../domain/contracts/chat/chat-message.ts";
import { InvalidChatMessageError } from "../../domain/chat/chat.errors.ts";
import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import type { ChatModel } from "../contracts/chat/chat-model.ts";
import type { SendChatMessage } from "../contracts/chat/send-chat-message.ts";
import type { SearchKnowledge } from "../contracts/knowledge/search-knowledge.ts";

export class SendChatMessageUseCase implements SendChatMessage {
  constructor(
    private readonly chatModel: ChatModel,
    private readonly searchKnowledge: SearchKnowledge,
    private readonly systemPrompt: string,
  ) {}

  async execute(input: CreateChatMessageInput[]): Promise<ChatMessage> {
    const messages: ChatMessage[] = input.map((message) => ChatMessage.create(message));

    const lastMessage: ChatMessage | undefined = messages.at(-1);
    if (lastMessage === undefined || lastMessage.role !== "user") {
      throw new InvalidChatMessageError("The last message must be from the user");
    }

    const results: SearchResult[] = await this.searchKnowledge.execute(lastMessage.content);

    const systemMessage: ChatMessage = ChatMessage.create({
      role: "system",
      content: `${this.systemPrompt}\n\n${this.#knowledgeContext(results)}`,
    });
    return this.chatModel.complete([systemMessage, ...messages]);
  }

  #knowledgeContext(results: SearchResult[]): string {
    if (results.length === 0) {
      return "Knowledge base documents for this question: none found.";
    }

    const documents = results.map(
      ({ chunk }) => `<document source="${chunk.documentId}">\n${chunk.content}\n</document>`,
    );
    return ["Knowledge base documents for this question:", ...documents].join("\n\n");
  }
}
