import type { ErrorRequestHandler } from "express";
import { ChatModelError, InvalidChatMessageError } from "../../domain/chat/chat.errors.ts";
import { EmbeddingModelError, KnowledgeRepositoryError } from "../../domain/knowledge/knowledge.errors.ts";
import type { Logger } from "../../shared/logger.ts";

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (err instanceof InvalidChatMessageError) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (err instanceof ChatModelError) {
      logger.error({ err }, "Chat model failed");
      res.status(502).json({ error: err.message });
      return;
    }

    if (err instanceof EmbeddingModelError) {
      logger.error({ err }, "Embedding model failed");
      res.status(502).json({ error: err.message });
      return;
    }

    if (err instanceof KnowledgeRepositoryError) {
      logger.error({ err }, "Knowledge base failed");
      res.status(503).json({ error: err.message });
      return;
    }

    logger.error({ err }, "Unhandled error");
    res.status(500).json({ error: "Internal server error" });
  };
}