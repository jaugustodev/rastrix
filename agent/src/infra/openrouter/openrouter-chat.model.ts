import type { OpenRouter } from "@openrouter/sdk";
import type { ChatModel } from "../../application/chat/interfaces/chat-model.ts";
import { ChatMessage } from "../../domain/chat/chat-message.entity.ts";
import type { OpenRouterConfig } from "../../shared/config.ts";
import type { ChatResult } from "@openrouter/sdk/models";
import { ChatModelError } from "../../domain/chat/chat.errors.ts";
import type { Logger } from "../../shared/logger.ts";
import { openRouterErrorMessage } from "./openrouter-error-message.ts";

export class OpenRouterChatModel implements ChatModel {
  constructor(
    private readonly client: OpenRouter,
    private readonly config: OpenRouterConfig,
    private readonly logger: Logger,
  ) {}

  async complete(messages: ChatMessage[]): Promise<ChatMessage> {
    const response = await this.#send(messages);
    this.#logUsage(response);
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

    return ChatMessage.create({
      role: "assistant",
      content,
      model: response.model,
    });
  }

  #logUsage(response: ChatResult): void {
    const usage = response.usage;
    if (!usage) {
      return;
    }

    this.logger.info(
      {
        model: response.model,
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        reasoningTokens: usage.completionTokensDetails?.reasoningTokens ?? 0,
        totalTokens: usage.totalTokens,
        costUsd: usage.cost ?? 0,
      },
      "OpenRouter usage",
    );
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
          stream: false,
        },
      }, {
        retryCodes: ["429", "5XX"],
        timeoutMs: 180_000, // Give up after 3 min if the provider hangs.
      });
    } catch (error) {
      throw new ChatModelError(openRouterErrorMessage(error));
    }
  }
}