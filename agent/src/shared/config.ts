import type { ProviderPreferences } from "@openrouter/sdk/models";

export interface OpenRouterConfig {
  apiKey: string;
  httpReferer: string;
  appTitle: string;
  models: string[];
  temperature: number;
  maxTokens: number;
  provider: ProviderPreferences;
}

export interface ChatConfig {
  systemPrompt: string;
}

export interface Config {
  port: number;
  chat: ChatConfig;
  openRouter: OpenRouterConfig;
}

const port = Number(process.env.PORT ?? 3100);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: "${process.env.PORT}"`);
}

const models = (process.env.CHAT_MODELS ?? "openrouter/free")
  .split(",")
  .map((model) => model.trim())
  .filter((model) => model !== "");

export const config: Config = {
  port,
  chat: {
    systemPrompt:
      "You are Rastrix, an assistant for SRE and incident investigation. " +
      "Answer clearly and briefly, in the same language as the question.",
  },
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY!,
    httpReferer: "https://github.com/jaugustodev/rastrix",
    appTitle: "Rastrix",
    models,
    temperature: 0.2,
    maxTokens: 2048,
    provider: {
      sort: {
        by: "throughput",
        partition: "none",
      },
    },
  },
};
