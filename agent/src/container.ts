import { OpenRouter } from "@openrouter/sdk";
import type { Express } from "express";
import type { Pool } from "pg";
import { createApp } from "./api/app.ts";
import { ChatController } from "./api/controllers/chat.controller.ts";
import { KnowledgeController } from "./api/controllers/knowledge.controller.ts";
import { createRouter } from "./api/routes.ts";
import { SendChatMessageUseCase } from "./application/chat/send-chat-message.use-case.ts";
import type { IngestDocuments } from "./application/contracts/knowledge/ingest-documents.ts";
import { IngestDocumentsUseCase } from "./application/knowledge/ingest-documents.use-case.ts";
import { SearchKnowledgeUseCase } from "./application/knowledge/search-knowledge.use-case.ts";
import { MarkdownDocumentLoader } from "./infra/markdown/markdown-document.loader.ts";
import { MarkdownChunker } from "./infra/markdown/markdown.chunker.ts";
import { logger } from "./infra/observability/logger.ts";
import { OpenRouterChatModel } from "./infra/openrouter/openrouter-chat.model.ts";
import { OpenRouterEmbeddingModel } from "./infra/openrouter/openrouter-embedding.model.ts";
import { createPool } from "./infra/postgres/pool.ts";
import { PostgresKeywordSearchRepository } from "./infra/postgres/repository/knowledge/keyword-search.repository.ts";
import { PostgresKnowledgeWriteRepository } from "./infra/postgres/repository/knowledge/knowledge-write.repository.ts";
import { PostgresSemanticSearchRepository } from "./infra/postgres/repository/knowledge/semantic-search.repository.ts";
import { config as defaultConfig } from "./shared/config.ts";
import type { Config } from "./shared/config.ts";

export interface Container {
  app: Express;
  pool: Pool;
  ingestDocuments: IngestDocuments;
}

export function createContainer(config: Config = defaultConfig): Container {
  // Infra: the OpenRouter SDK client and our adapters around it
  const openRouter = new OpenRouter({
    apiKey: config.openRouter.apiKey,
    httpReferer: config.openRouter.httpReferer,
    appTitle: config.openRouter.appTitle,
    // Retry failed calls, waiting a bit longer each time
    retryConfig: {
      strategy: "backoff",
      backoff: {
        initialInterval: 500, // first wait: 0.5s
        maxInterval: 5_000, // longest wait: 5s
        exponent: 1.5, // how fast the wait grows
        maxElapsedTime: 15_000, // give up after 15s
      },
      retryConnectionErrors: true, // also retry network errors
    },
  });
  const chatModel = new OpenRouterChatModel(openRouter, config.openRouter, logger);
  const embeddingModel = new OpenRouterEmbeddingModel(openRouter, config.embedding, logger);

  // Postgres: the app's only pool, created once here. Every Postgres repository receives this same pool.
  const pool = createPool(config.database, logger);
  const knowledgeWriteRepository = new PostgresKnowledgeWriteRepository(pool);
  const semanticSearchRepository = new PostgresSemanticSearchRepository(pool);
  const keywordSearchRepository = new PostgresKeywordSearchRepository(pool);

  // Knowledge: ingestion and hybrid search
  const ingestDocuments = new IngestDocumentsUseCase(
    new MarkdownDocumentLoader(config.knowledge.dir),
    new MarkdownChunker({
      chunkSize: config.knowledge.chunkSize,
      chunkOverlap: config.knowledge.chunkOverlap,
    }),
    embeddingModel,
    knowledgeWriteRepository,
  );
  const searchKnowledge = new SearchKnowledgeUseCase(
    embeddingModel,
    semanticSearchRepository,
    keywordSearchRepository,
    config.knowledge.search,
  );
  const knowledgeController = new KnowledgeController(searchKnowledge);

  // Chat
  const sendChatMessage = new SendChatMessageUseCase(
    chatModel,
    searchKnowledge,
    config.chat.systemPrompt,
  );
  const chatController = new ChatController(sendChatMessage);

  const app = createApp(createRouter(chatController, knowledgeController), logger);

  return { app, pool, ingestDocuments };
}
