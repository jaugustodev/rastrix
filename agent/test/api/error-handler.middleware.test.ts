import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import { ChatModelError, InvalidChatMessageError } from "../../src/domain/chat/chat.errors.ts";
import { EmbeddingModelError, KnowledgeRepositoryError } from "../../src/domain/knowledge/knowledge.errors.ts";

function handle(err: Error) {
  const logger = { info: vi.fn(), error: vi.fn() };
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);

  const errorHandler = createErrorHandler(logger);
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn() as NextFunction);

  return { res, logger };
}

describe("errorHandler", () => {
  it("returns 400 with the message for InvalidChatMessageError", () => {
    const { res, logger } = handle(new InvalidChatMessageError("Message content is required"));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Message content is required" });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("returns 502 with the message and logs it for ChatModelError", () => {
    const { res, logger } = handle(new ChatModelError("No auth credentials found"));

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ error: "No auth credentials found" });
    expect(logger.error).toHaveBeenCalled();
  });

  it("returns 502 with the message and logs it for EmbeddingModelError", () => {
    const { res, logger } = handle(new EmbeddingModelError("Insufficient credits"));

    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ error: "Insufficient credits" });
    expect(logger.error).toHaveBeenCalled();
  });

  it("returns 503 with the message and logs it for KnowledgeRepositoryError", () => {
    const err = new KnowledgeRepositoryError("The knowledge base search by words failed");

    const { res, logger } = handle(err);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({ error: "The knowledge base search by words failed" });
    expect(logger.error).toHaveBeenCalledWith({ err }, "Knowledge base failed");
  });

  it("returns 500 without leaking details and logs any other error", () => {
    const err = new Error("something secret broke");

    const { res, logger } = handle(err);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
    expect(logger.error).toHaveBeenCalledWith({ err }, "Unhandled error");
  });
});