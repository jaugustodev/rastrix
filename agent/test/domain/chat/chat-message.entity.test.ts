import { describe, expect, it } from "vitest";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { InvalidChatMessageError } from "../../../src/domain/chat/chat.errors.ts";

describe("ChatMessage", () => {
  describe("create", () => {
    it("creates a message with the given role and content", () => {
      const message = ChatMessage.create({ role: "user", content: "What is p95 latency?" });

      expect(message.role).toBe("user");
      expect(message.content).toBe("What is p95 latency?");
    });

    it("accepts every chat role", () => {
      const system = ChatMessage.create({ role: "system", content: "You are an SRE assistant." });
      const user = ChatMessage.create({ role: "user", content: "Hi" });
      const assistant = ChatMessage.create({ role: "assistant", content: "Hello!" });

      expect(system.role).toBe("system");
      expect(user.role).toBe("user");
      expect(assistant.role).toBe("assistant");
    });

    it("rejects empty content", () => {
      expect(() => ChatMessage.create({ role: "user", content: "" })).toThrow(
        InvalidChatMessageError,
      );
    });

    it("rejects content with only spaces", () => {
      expect(() => ChatMessage.create({ role: "user", content: "   " })).toThrow(
        "Message content is required",
      );
    });
  });

  describe("toJSON", () => {
    it("returns the format OpenRouter expects", () => {
      const message = ChatMessage.create({ role: "user", content: "Hi" });

      expect(message.toJSON()).toEqual({ role: "user", content: "Hi" });
    });

    it("is used by JSON.stringify", () => {
      const message = ChatMessage.create({ role: "assistant", content: "Hello!" });

      expect(JSON.stringify([message])).toBe('[{"role":"assistant","content":"Hello!"}]');
    });
  });
});