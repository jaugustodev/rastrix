import { describe, expect, it } from "vitest";
import { ChatMessage } from "../../../src/domain/chat/chat-message.entity.ts";
import { InvalidChatMessageError } from "../../../src/domain/chat/chat.errors.ts";

describe("ChatMessage", () => {
  describe("create", () => {
    it("creates a message with the given role and content", () => {
      const message = ChatMessage.create({ role: "user", content: "What is p95 latency?" });

      expect(message.role).toBe("user");
      expect(message.content).toBe("What is p95 latency?");
      expect(message.model).toBeUndefined();
    });

    it("accepts every chat role", () => {
      const system = ChatMessage.create({ role: "system", content: "You are an SRE assistant." });
      const user = ChatMessage.create({ role: "user", content: "Hi" });
      const assistant = ChatMessage.create({ role: "assistant", content: "Hello!" });

      expect(system.role).toBe("system");
      expect(user.role).toBe("user");
      expect(assistant.role).toBe("assistant");
    });

    it("keeps the model that wrote an assistant message", () => {
      const message = ChatMessage.create({
        role: "assistant",
        content: "Hello!",
        model: "google/gemma-4-31b-it:free",
      });

      expect(message.model).toBe("google/gemma-4-31b-it:free");
    });

    it("rejects a model on a message that is not from the assistant", () => {
      expect(() =>
        ChatMessage.create({ role: "user", content: "Hi", model: "google/gemma-4-31b-it:free" }),
      ).toThrow("Only assistant messages can have a model");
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
    it("returns role, content and model", () => {
      const message = ChatMessage.create({
        role: "assistant",
        content: "Hello!",
        model: "google/gemma-4-31b-it:free",
      });

      expect(message.toJSON()).toEqual({
        role: "assistant",
        content: "Hello!",
        model: "google/gemma-4-31b-it:free",
      });
    });

    it("leaves the model out of the JSON when there is none", () => {
      const message = ChatMessage.create({ role: "user", content: "Hi" });

      expect(JSON.stringify([message])).toBe('[{"role":"user","content":"Hi"}]');
    });
  });
});