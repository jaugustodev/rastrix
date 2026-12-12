import { OpenRouterError } from "@openrouter/sdk/models/errors";

export function openRouterErrorMessage(error: unknown): string {
  if (error instanceof OpenRouterError) {
    if (error.statusCode === 401) {
      return "Invalid OpenRouter API key. Check OPENROUTER_API_KEY in agent/.env.";
    }
    if (error.statusCode === 402) {
      return "Your OpenRouter account has no credits left. Add credits at https://openrouter.ai/settings/credits.";
    }
  }
  return error instanceof Error ? error.message : String(error);
}