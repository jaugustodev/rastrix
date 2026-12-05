import { beforeEach, describe, expect, it, vi } from "vitest";
import { SendChatMessageUseCase } from "../../../src/application/chat/send-chat-message.use-case.ts";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { InvalidChatMessageError } from "../../../src/domain/chat/chat.errors.ts";

const SYSTEM_PROMPT = "You are Rastrix.";

describe("SendChatMessageUseCase", () => {
  const chatModel = { complete: vi.fn() };
  let useCase: SendChatMessageUseCase;

  beforeEach(() => {
    vi.resetAllMocks();
    useCase = new SendChatMessageUseCase(chatModel, SYSTEM_PROMPT);
  });

  it("adds the system prompt before the conversation and returns the model answer", async () => {
    const answer = ChatMessage.create({ role: "assistant", content: "It is the 95th percentile." });
    chatModel.complete.mockResolvedValue(answer);

    const result = await useCase.execute([{ role: "user", content: "What is p95 latency?" }]);

    expect(result).toBe(answer);
    expect(chatModel.complete).toHaveBeenCalledWith([
      ChatMessage.create({ role: "system", content: SYSTEM_PROMPT }),
      ChatMessage.create({ role: "user", content: "What is p95 latency?" }),
    ]);
  });

  it("keeps the caller's system message instead of adding the default one", async () => {
    chatModel.complete.mockResolvedValue(ChatMessage.create({ role: "assistant", content: "Ok" }));

    await useCase.execute([
      { role: "system", content: "Answer only with yes or no." },
      { role: "user", content: "Is p95 a percentile?" },
    ]);

    expect(chatModel.complete).toHaveBeenCalledWith([
      ChatMessage.create({ role: "system", content: "Answer only with yes or no." }),
      ChatMessage.create({ role: "user", content: "Is p95 a percentile?" }),
    ]);
  });

  it("turns every input into a ChatMessage before calling the model", async () => {
    chatModel.complete.mockResolvedValue(ChatMessage.create({ role: "assistant", content: "Hi" }));

    await useCase.execute([{ role: "user", content: "Hello" }]);

    const [messages] = chatModel.complete.mock.calls[0] ?? [];
    for (const message of messages) {
      expect(message).toBeInstanceOf(ChatMessage);
    }
  });

  it("rejects a conversation whose last message is not from the user", async () => {
    await expect(
      useCase.execute([
        { role: "user", content: "Hello" },
        { role: "assistant", content: "Hi!" },
      ]),
    ).rejects.toThrow(new InvalidChatMessageError("The last message must be from the user"));
    expect(chatModel.complete).not.toHaveBeenCalled();
  });

  it("rejects an empty conversation", async () => {
    await expect(useCase.execute([])).rejects.toThrow(InvalidChatMessageError);
    expect(chatModel.complete).not.toHaveBeenCalled();
  });

  it("rejects a message with empty content", async () => {
    await expect(useCase.execute([{ role: "user", content: "  " }])).rejects.toThrow(
      "Message content is required",
    );
    expect(chatModel.complete).not.toHaveBeenCalled();
  });
});