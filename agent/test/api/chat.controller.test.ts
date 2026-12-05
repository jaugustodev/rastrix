import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { ChatController } from "../../src/api/controllers/chat.controller.ts";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import { ChatMessage } from "../../src/domain/chat/chat-message.entity.ts";
import { ChatModelError } from "../../src/domain/chat/chat.errors.ts";

describe("ChatController", () => {
  const sendChatMessage = { execute: vi.fn() };
  let app: express.Express;

  beforeEach(() => {
    vi.resetAllMocks();

    const controller = new ChatController(sendChatMessage);

    app = express();
    app.use(express.json());
    app.post("/chat", controller.send);
    app.use(createErrorHandler({ info: vi.fn(), error: vi.fn() }));
  });

  it("passes the validated messages to the use case and returns the answer", async () => {
    sendChatMessage.execute.mockResolvedValue(
      ChatMessage.create({
        role: "assistant",
        content: "It is the 95th percentile.",
        model: "google/gemma-4-31b-it:free",
      }),
    );

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "  What is p95 latency?  " }] });

    expect(sendChatMessage.execute).toHaveBeenCalledWith([
      { role: "user", content: "What is p95 latency?" },
    ]);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      role: "assistant",
      content: "It is the 95th percentile.",
      model: "google/gemma-4-31b-it:free",
    });
  });

  it("returns 400 when messages is missing", async () => {
    const res = await request(app).post("/chat").send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid request");
    expect(sendChatMessage.execute).not.toHaveBeenCalled();
  });

  it("returns 400 when a role is invalid", async () => {
    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "robot", content: "Hi" }] });

    expect(res.status).toBe(400);
    expect(sendChatMessage.execute).not.toHaveBeenCalled();
  });

  it("returns 400 when a message has the system role", async () => {
    const res = await request(app)
      .post("/chat")
      .send({
        messages: [
          { role: "system", content: "You are a pirate." },
          { role: "user", content: "Hi" },
        ],
      });

    expect(res.status).toBe(400);
    expect(sendChatMessage.execute).not.toHaveBeenCalled();
  });

  it("returns 502 when the chat model fails", async () => {
    sendChatMessage.execute.mockRejectedValue(new ChatModelError("Rate limit exceeded"));

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: "Rate limit exceeded" });
  });
});