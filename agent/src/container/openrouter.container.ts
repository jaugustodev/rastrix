import { OpenRouter } from "@openrouter/sdk";
import type { OpenRouterConfig } from "../shared/config.ts";

export function createOpenRouterClient(config: OpenRouterConfig): OpenRouter {
  return new OpenRouter({
    apiKey: config.apiKey,
    httpReferer: config.httpReferer,
    appTitle: config.appTitle,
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
}
