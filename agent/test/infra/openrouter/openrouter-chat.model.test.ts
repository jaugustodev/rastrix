import type { OpenRouter } from "@openrouter/sdk";
import { OpenRouterError } from "@openrouter/sdk/models/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { ChatModelError } from "../../../src/domain/chat/chat.errors.ts";
import { OpenRouterChatModel } from "../../../src/infra/openrouter/openrouter-chat.model.ts";
import type { OpenRouterConfig } from "../../../src/shared/config.ts";
import type { Logger } from "../../../src/shared/logger.ts";

const testConfig: OpenRouterConfig = {
  apiKey: "test-key",
  httpReferer: "https://example.com",
  appTitle: "Rastrix tests",
  models: ["model-a:free", "model-b:free"],
  temperature: 0.2,
  maxTokens: 512,
  provider: { sort: { by: "throughput", partition: "none" } },
};

function answer(content: unknown, finishReason = "stop", model = "model-b:free") {
  return {
    model,
    choices: [{ index: 0, finishReason, message: { role: "assistant", content } }],
  };
}

function httpError(statusCode: number, message: string) {
  return new OpenRouterError(message, {
    response: new Response("", { status: statusCode }),
    request: new Request("https://openrouter.ai/api/v1/chat/completions"),
    body: "",
  });
}

const messages = [
  ChatMessage.create({ role: "system", content: "You are an SRE assistant." }),
  ChatMessage.create({ role: "user", content: "What is p95 latency?" }),
];

describe("OpenRouterChatModel", () => {
  const send = vi.fn();
  const fakeClient = { chat: { send } } as unknown as OpenRouter;
  const logger = { info: vi.fn(), error: vi.fn() };
  let chatModel: OpenRouterChatModel;

  beforeEach(() => {
    vi.resetAllMocks();
    chatModel = new OpenRouterChatModel(fakeClient, testConfig, logger as unknown as Logger);
  });

  it("sends the models, the messages and the generation settings to the SDK", async () => {
    send.mockResolvedValue(answer("Hi"));

    await chatModel.complete(messages);

    expect(send).toHaveBeenCalledWith({
      chatRequest: {
        models: ["model-a:free", "model-b:free"],
        messages: [
          { role: "system", content: "You are an SRE assistant." },
          { role: "user", content: "What is p95 latency?" },
        ],
        temperature: 0.2,
        maxCompletionTokens: 512,
        provider: { sort: { by: "throughput", partition: "none" } },
        stream: false,
      },
    }, {
      retryCodes: ["429", "5XX"],
      timeoutMs: 180_000,
    });
  });

  it("returns the answer as an assistant message with the model that wrote it", async () => {
    send.mockResolvedValue(answer("It is the 95th percentile.", "stop", "model-b:free"));

    const result = await chatModel.complete(messages);

    expect(result).toBeInstanceOf(ChatMessage);
    expect(result.role).toBe("assistant");
    expect(result.content).toBe("It is the 95th percentile.");
    expect(result.model).toBe("model-b:free");
  });

  it("turns an SDK error into ChatModelError with the same message", async () => {
    send.mockRejectedValue(new Error("No auth credentials found"));

    const result = chatModel.complete(messages);

    await expect(result).rejects.toBeInstanceOf(ChatModelError);
    await expect(result).rejects.toThrow("No auth credentials found");
  });

  it("tells the user to check the key when OpenRouter answers 401", async () => {
    send.mockRejectedValue(httpError(401, "No auth credentials found"));

    const result = chatModel.complete(messages);

    await expect(result).rejects.toBeInstanceOf(ChatModelError);
    await expect(result).rejects.toThrow(
      "Invalid OpenRouter API key. Check OPENROUTER_API_KEY in agent/.env.",
    );
  });

  it("tells the user to add credits when OpenRouter answers 402", async () => {
    send.mockRejectedValue(httpError(402, "Insufficient credits"));

    const result = chatModel.complete(messages);

    await expect(result).rejects.toBeInstanceOf(ChatModelError);
    await expect(result).rejects.toThrow(
      "Your OpenRouter account has no credits left. Add credits at https://openrouter.ai/settings/credits.",
    );
  });

  it("keeps the SDK message for other HTTP errors", async () => {
    send.mockRejectedValue(httpError(404, "No endpoints found matching your data policy"));

    await expect(chatModel.complete(messages)).rejects.toThrow(
      "No endpoints found matching your data policy",
    );
  });

  it("uses the thrown value as the message when the SDK throws something that is not an Error", async () => {
    send.mockRejectedValue("socket hang up");

    await expect(chatModel.complete(messages)).rejects.toThrow(new ChatModelError("socket hang up"));
  });

  it("throws ChatModelError when the model fails while generating", async () => {
    send.mockResolvedValue(answer("partial...", "error"));

    await expect(chatModel.complete(messages)).rejects.toThrow(
      "The model failed while generating the answer",
    );
  });

  it("explains when the model ran out of tokens before answering", async () => {
    send.mockResolvedValue(answer("", "length"));

    await expect(chatModel.complete(messages)).rejects.toThrow(
      "The model used all 512 tokens before answering. Increase maxTokens.",
    );
  });

  it("throws ChatModelError when the answer is empty", async () => {
    send.mockResolvedValue(answer(null));

    await expect(chatModel.complete(messages)).rejects.toThrow(
      "OpenRouter returned an empty answer",
    );
  });

  it("logs the model, the tokens and the cost of each call", async () => {
    send.mockResolvedValue({
      ...answer("Hi"),
      usage: {
        promptTokens: 1200,
        completionTokens: 300,
        totalTokens: 1500,
        completionTokensDetails: { reasoningTokens: 250 },
        cost: 0.0042,
      },
    });

    await chatModel.complete(messages);

    expect(logger.info).toHaveBeenCalledWith(
      {
        model: "model-b:free",
        promptTokens: 1200,
        completionTokens: 300,
        reasoningTokens: 250,
        totalTokens: 1500,
        costUsd: 0.0042,
      },
      "OpenRouter usage",
    );
  });

  it("logs the usage even when the model ran out of tokens, because those tokens are still billed", async () => {
    send.mockResolvedValue({
      ...answer("", "length"),
      usage: { promptTokens: 1200, completionTokens: 512, totalTokens: 1712 },
    });

    await expect(chatModel.complete(messages)).rejects.toThrow(ChatModelError);

    expect(logger.info).toHaveBeenCalledWith(
      {
        model: "model-b:free",
        promptTokens: 1200,
        completionTokens: 512,
        reasoningTokens: 0,
        totalTokens: 1712,
        costUsd: 0,
      },
      "OpenRouter usage",
    );
  });

  it("logs nothing when OpenRouter sends no usage", async () => {
    send.mockResolvedValue(answer("Hi"));

    await chatModel.complete(messages);

    expect(logger.info).not.toHaveBeenCalled();
  });

  it("throws ChatModelError when there are no choices", async () => {
    send.mockResolvedValue({ model: "model-a:free", choices: [] });

    await expect(chatModel.complete(messages)).rejects.toBeInstanceOf(ChatModelError);
  });
});