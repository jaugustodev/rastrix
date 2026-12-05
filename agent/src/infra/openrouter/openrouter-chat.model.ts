import type { OpenRouter } from "@openrouter/sdk";
import { ChatMessage } from "../../domain/chat/chat-message.entity.js";
import type { ChatModel } from "../../domain/chat/chat-model.ts";
import type { OpenRouterConfig } from "../../shared/config.ts";
import type { ChatResult } from "@openrouter/sdk/models";
import { ChatModelError } from "../../domain/chat/chat.errors.ts";

export class OpenRouterChatModel implements ChatModel {
    constructor(
        private readonly client: OpenRouter,
        private readonly config: OpenRouterConfig
    ) {} 

  async complete(messages: ChatMessage[]): Promise<ChatMessage> {
    const response = await this.#send(messages);
    const choice = response.choices[0];

    if (choice?.finishReason === "error") {
      throw new ChatModelError("The model failed while generating the answer");
    }

    const content = choice?.message.content;
    if (typeof content !== "string" || content.trim() === "") {
      if (choice?.finishReason === "length") {
        throw new ChatModelError(
          `The model used all ${this.config.maxTokens} tokens before answering. Increase maxTokens.`,
        );
      }
      throw new ChatModelError("OpenRouter returned an empty answer");
    }

    return ChatMessage.create({ role: "assistant", content, model: response.model });
  }

    async #send(messages: ChatMessage[]): Promise<ChatResult> {
        try {
            return await this.client.chat.send({
                chatRequest: {
                    models: this.config.models,
                    messages: messages.map(({ role, content }) => ({ role, content })),
                    temperature: this.config.temperature,
                    maxCompletionTokens: this.config.maxTokens,
                    provider: this.config.provider,
                    stream: false
                }
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            throw new ChatModelError(message);
        }
    }
}