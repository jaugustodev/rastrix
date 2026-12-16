import { beforeEach, describe, expect, it, vi } from "vitest";
import { SendChatMessageUseCase } from "../../../src/application/chat/send-chat-message.use-case.ts";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { InvalidChatMessageError } from "../../../src/domain/chat/chat.errors.ts";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { EmbeddingModelError } from "../../../src/domain/knowledge/knowledge.errors.ts";
import { SearchResult } from "../../../src/domain/knowledge/search-result.entity.ts";

const SYSTEM_PROMPT = "You are Rastrix.";

const found = (documentId: string, content: string) =>
  SearchResult.create({ chunk: Chunk.create({ documentId, content, position: 0 }), score: 0.03, similarity: 0.4 });

describe("SendChatMessageUseCase", () => {
  const chatModel = { complete: vi.fn() };
  const searchKnowledge = { execute: vi.fn() };
  let useCase: SendChatMessageUseCase;

  beforeEach(() => {
    vi.resetAllMocks();
    searchKnowledge.execute.mockResolvedValue([]);
    useCase = new SendChatMessageUseCase(chatModel, searchKnowledge, SYSTEM_PROMPT);
  });

  it("puts one system message before the conversation and returns the model answer", async () => {
    const answer = ChatMessage.create({ role: "assistant", content: "It is the 95th percentile." });
    chatModel.complete.mockResolvedValue(answer);

    const result = await useCase.execute([{ role: "user", content: "What is p95 latency?" }]);

    expect(result).toBe(answer);
    expect(chatModel.complete).toHaveBeenCalledWith([
      ChatMessage.create({
        role: "system",
        content: "You are Rastrix.\n\nKnowledge base documents for this question: none found.",
      }),
      ChatMessage.create({ role: "user", content: "What is p95 latency?" }),
    ]);
  });

  it("searches the knowledge base with the last message", async () => {
    chatModel.complete.mockResolvedValue(ChatMessage.create({ role: "assistant", content: "Yes." }));

    await useCase.execute([
      { role: "user", content: "Hi" },
      { role: "assistant", content: "Hello!" },
      { role: "user", content: "Did the disk ever fill up?" },
    ]);

    expect(searchKnowledge.execute).toHaveBeenCalledExactlyOnceWith("Did the disk ever fill up?");
  });

  it("gives the model every chunk found, with the file it came from", async () => {
    searchKnowledge.execute.mockResolvedValue([
      found("postmortems/disk.md", "The disk filled up."),
      found("postmortems/down.md", "connect ECONNREFUSED"),
    ]);
    chatModel.complete.mockResolvedValue(ChatMessage.create({ role: "assistant", content: "Yes." }));

    await useCase.execute([{ role: "user", content: "Did the disk ever fill up?" }]);

    const [messages] = chatModel.complete.mock.calls[0] ?? [];
    expect(messages[0].content).toBe(
      [
        "You are Rastrix.",
        "Knowledge base documents for this question:",
        '<document source="postmortems/disk.md">\nThe disk filled up.\n</document>',
        '<document source="postmortems/down.md">\nconnect ECONNREFUSED\n</document>',
      ].join("\n\n"),
    );
  });

  it("does not answer when the search fails, so a failure never looks like 'nothing was found'", async () => {
    searchKnowledge.execute.mockRejectedValue(new EmbeddingModelError("OpenRouter is down"));

    await expect(useCase.execute([{ role: "user", content: "Did the disk ever fill up?" }])).rejects.toThrow(
      new EmbeddingModelError("OpenRouter is down"),
    );
    expect(chatModel.complete).not.toHaveBeenCalled();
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
    expect(searchKnowledge.execute).not.toHaveBeenCalled();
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
