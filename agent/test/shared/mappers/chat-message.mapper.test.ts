import { describe, expect, it } from "vitest";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { toChatMessageResponse } from "../../../src/shared/mappers/chat-message.mapper.ts";

describe("toChatMessageResponse", () => {
  it("maps an assistant message with the model that wrote it", () => {
    const message = ChatMessage.create({
      role: "assistant",
      content: "It is the 95th percentile.",
      model: "google/gemma-4-31b-it:free",
    });

    expect(toChatMessageResponse(message)).toEqual({
      role: "assistant",
      content: "It is the 95th percentile.",
      model: "google/gemma-4-31b-it:free",
    });
  });

  it("leaves the model undefined for a message without one", () => {
    const message = ChatMessage.create({ role: "user", content: "What is p95 latency?" });

    expect(toChatMessageResponse(message)).toEqual({
      role: "user",
      content: "What is p95 latency?",
      model: undefined,
    });
  });

  it("leaves the model out of the JSON when there is none", () => {
    const message = ChatMessage.create({ role: "user", content: "Hi" });

    expect(JSON.stringify(toChatMessageResponse(message))).toBe('{"role":"user","content":"Hi"}');
  });
});
