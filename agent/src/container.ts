import { OpenRouter } from "@openrouter/sdk";
import type { Express } from "express";
import { createApp } from "./api/app.ts";
import { ChatController } from "./api/controllers/chat.controller.ts";
import { EmbeddingController } from "./api/controllers/embedding.controller.ts";
import { createRouter } from "./api/routes.ts";
import { SendChatMessageUseCase } from "./application/chat/send-chat-message.use-case.ts";
import { EmbedTextUseCase } from "./application/knowledge/embed-text.use-case.ts";
import { OpenRouterChatModel } from "./infra/openrouter/openrouter-chat.model.ts";
import { OpenRouterEmbeddingModel } from "./infra/openrouter/openrouter-embedding.model.ts";
import { config as defaultConfig } from "./shared/config.ts";
import type { Config } from "./shared/config.ts";

export interface Container {
  app: Express;
}

export function createContainer(config: Config = defaultConfig): Container {
  // Infra: the OpenRouter SDK client and our adapter around it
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
  const chatModel = new OpenRouterChatModel(openRouter, config.openRouter, console);

  // Application: the use case receives the infra through its interface
  const sendChatMessage = new SendChatMessageUseCase(
    chatModel,
    config.chat.systemPrompt,
  );

  // API: the controller receives the use case through its interface
  const chatController = new ChatController(sendChatMessage);

  // Knowledge: adapter -> use case -> controller, each one receives the previous through its interface
  const embeddingModel = new OpenRouterEmbeddingModel(openRouter, config.embedding, console);
  const embedText = new EmbedTextUseCase(embeddingModel);
  const embeddingController = new EmbeddingController(embedText);

  const app = createApp(createRouter(chatController, embeddingController), console);

  return { app };
}
