import type { OpenRouter } from "@openrouter/sdk";
import { ChatController } from "../api/controllers/chat.controller.ts";
import { SendChatMessageUseCase } from "../application/chat/send-chat-message.use-case.ts";
import type { SearchKnowledge } from "../application/knowledge/interfaces/search-knowledge.ts";
import { OpenRouterChatModel } from "../infra/openrouter/openrouter-chat.model.ts";
import type { Config } from "../shared/config.ts";
import type { Logger } from "../shared/logger.ts";

export interface ChatModuleDeps {
  config: Config;
  openRouter: OpenRouter;
  searchKnowledge: SearchKnowledge;
  logger: Logger;
}

export interface ChatModule {
  chatController: ChatController;
}

export function createChatModule({
  config,
  openRouter,
  searchKnowledge,
  logger,
}: ChatModuleDeps): ChatModule {
  const chatModel = new OpenRouterChatModel(openRouter, config.openRouter, logger);
  const sendChatMessage = new SendChatMessageUseCase(
    chatModel,
    searchKnowledge,
    config.chat.systemPrompt,
  );
  const chatController = new ChatController(sendChatMessage);

  return { chatController };
}
