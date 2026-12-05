import { OpenRouter } from "@openrouter/sdk";
import type { Express } from "express";
import { createApp } from "./api/app.ts";
import { ChatController } from "./api/controllers/chat.controller.ts";
import { createRouter } from "./api/routes.ts";
import { SendChatMessageUseCase } from "./application/chat/send-chat-message.use-case.ts";
import { OpenRouterChatModel } from "./infra/openrouter/openrouter-chat.model.ts";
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
    retryConfig: {
      strategy: "backoff",
      backoff: {
        initialInterval: 500,
        maxInterval: 5_000,
        exponent: 1.5,
        maxElapsedTime: 15_000,
      },
      retryConnectionErrors: true,
    },
  });
  const chatModel = new OpenRouterChatModel(openRouter, config.openRouter);

  // Application: the use case receives the infra through its interface
  const sendChatMessage = new SendChatMessageUseCase(chatModel, config.chat.systemPrompt);

  // API: the controller receives the use case through its interface
  const chatController = new ChatController(sendChatMessage);

  const app = createApp(createRouter(chatController), console);

  return { app };
}