import type { OpenRouter } from "@openrouter/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { ChatModelError } from "../../../src/domain/chat/chat.errors.ts";
import { OpenRouterChatModel } from "../../../src/infra/openrouter/openrouter-chat.model.ts";
import type { OpenRouterConfig } from "../../../src/shared/config.ts";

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

const messages = [
  ChatMessage.create({ role: "system", content: "You are an SRE assistant." }),
  ChatMessage.create({ role: "user", content: "What is p95 latency?" }),
];

describe("OpenRouterChatModel", () => {
  const send = vi.fn();
  const fakeClient = { chat: { send } } as unknown as OpenRouter;
  let chatModel: OpenRouterChatModel;

  beforeEach(() => {
    vi.resetAllMocks();
    chatModel = new OpenRouterChatModel(fakeClient, testConfig);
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

  it("throws ChatModelError when there are no choices", async () => {
    send.mockResolvedValue({ model: "model-a:free", choices: [] });

    await expect(chatModel.complete(messages)).rejects.toBeInstanceOf(ChatModelError);
  });
});