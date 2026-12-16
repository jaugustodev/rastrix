import type { OpenRouter } from "@openrouter/sdk";
import type { Pool } from "pg";
import { KnowledgeController } from "../api/controllers/knowledge.controller.ts";
import { IngestDocumentsUseCase } from "../application/knowledge/ingest-documents.use-case.ts";
import type { IngestDocuments } from "../application/knowledge/interfaces/ingest-documents.ts";
import type { SearchKnowledge } from "../application/knowledge/interfaces/search-knowledge.ts";
import { SearchKnowledgeUseCase } from "../application/knowledge/search-knowledge.use-case.ts";
import { MarkdownDocumentLoader } from "../infra/markdown/markdown-document.loader.ts";
import { MarkdownChunker } from "../infra/markdown/markdown.chunker.ts";
import { OpenRouterEmbeddingModel } from "../infra/openrouter/openrouter-embedding.model.ts";
import { PostgresKeywordSearchRepository } from "../infra/postgres/repository/knowledge/keyword-search.repository.ts";
import { PostgresKnowledgeWriteRepository } from "../infra/postgres/repository/knowledge/knowledge-write.repository.ts";
import { PostgresSemanticSearchRepository } from "../infra/postgres/repository/knowledge/semantic-search.repository.ts";
import type { Config } from "../shared/config.ts";
import type { Logger } from "../shared/logger.ts";

export interface KnowledgeModuleDeps {
  config: Config;
  openRouter: OpenRouter;
  pool: Pool;
  logger: Logger;
}

export interface KnowledgeModule {
  knowledgeController: KnowledgeController;
  ingestDocuments: IngestDocuments;
  searchKnowledge: SearchKnowledge;
}

export function createKnowledgeModule({
  config,
  openRouter,
  pool,
  logger,
}: KnowledgeModuleDeps): KnowledgeModule {
  const embeddingModel = new OpenRouterEmbeddingModel(openRouter, config.embedding, logger);

  const knowledgeWriteRepository = new PostgresKnowledgeWriteRepository(pool);
  const semanticSearchRepository = new PostgresSemanticSearchRepository(pool);
  const keywordSearchRepository = new PostgresKeywordSearchRepository(pool);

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

  return {
    knowledgeController,
    ingestDocuments,
    searchKnowledge,
  };
}
