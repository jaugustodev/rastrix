import { createApp } from "./api/app.ts";
import { createRouter } from "./api/routes.ts";
import { createChatModule } from "./container/chat.container.ts";
import { createKnowledgeModule } from "./container/knowledge.container.ts";
import { createOpenRouterClient } from "./container/openrouter.container.ts";
import { logger } from "./infra/observability/logger.ts";
import { createPool } from "./infra/postgres/pool.ts";
import { config as defaultConfig } from "./shared/config.ts";
import type { Config } from "./shared/config.ts";

export function createContainer(config: Config = defaultConfig) {
  const openRouter = createOpenRouterClient(config.openRouter);
  const pool = createPool(config.database, logger);

  const knowledge = createKnowledgeModule({ config, openRouter, pool, logger });
  const chat = createChatModule({
    config,
    openRouter,
    searchKnowledge: knowledge.searchKnowledge,
    logger
  });

  const app = createApp(
    createRouter(chat.chatController, knowledge.knowledgeController),
    logger,
  );

  return { app, pool, ingestDocuments: knowledge.ingestDocuments };
}
