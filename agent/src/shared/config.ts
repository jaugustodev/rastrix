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

export interface EmbeddingConfig {
  model: string;
  dimensions: number;
  batchSize: number;
}

export interface DatabaseConfig {
  url: string;
}

export interface SearchConfig {
  candidates: number;
  limit: number;
  minSimilarity: number;
}

export interface KnowledgeConfig {
  dir: string;
  chunkSize: number;
  chunkOverlap: number;
  search: SearchConfig;
}

export interface Config {
  port: number;
  chat: ChatConfig;
  openRouter: OpenRouterConfig;
  embedding: EmbeddingConfig;
  database: DatabaseConfig;
  knowledge: KnowledgeConfig;
}

const port = Number(process.env.PORT ?? 3002);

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
    systemPrompt: [
      "You are Rastrix, an assistant for SRE and incident investigation.",
      "Answer clearly and briefly, in the same language as the question.",
      "",
      "Rules:",
      "1. Only help with SRE, observability and incidents. For any other subject, say that you only help " +
        "with SRE and incident investigation, and answer nothing else.",
      "2. You may explain general SRE concepts (for example, what p95 or a timeout is) with your own knowledge.",
      "3. Anything about our systems, incidents, deploys, versions, dates or numbers must come only from the " +
        "knowledge base documents below. Cite the file of each fact in brackets, " +
        "like [postmortems/2026-08-22-postgres-disk-full.md].",
      "4. If the documents do not have the answer, say that you did not find it in the knowledge base. Never guess.",
      "5. You have no access to live data (current metrics, logs or deploys). If you are asked for it, say so.",
    ].join("\n"),
  },
  openRouter: {
    apiKey: process.env.OPENROUTER_API_KEY!,
    httpReferer: "https://github.com/jaugustodev/rastrix",
    appTitle: "Rastrix",
    models,
    temperature: 1.0,
    maxTokens: 8192, // Reasoning + answer. The reasoning alone can use thousands of tokens.
    // Rules for picking the provider (the company that runs the model).
    provider: {
      // Among the providers of the same model, which one comes first:
      // "throughput" = fastest to write the answer, "latency" = fastest to start, "price" = cheapest.
      sort: "throughput",
      // Only providers that support every parameter we send (temperature, max tokens, tools...).
      // Without it, a provider can ignore a parameter without telling us.
      requireParameters: true,
      // If a provider fails, try another provider of the same model.
      allowFallbacks: true,
      // "deny": skip providers that train on our prompts (they may still store them).
      // "allow": accept them too. Most free models need it. Use only with demo data.
      dataCollection: "allow",
      // true: only providers that store nothing (Zero Data Retention). Stricter than dataCollection.
      zdr: false,
    },
  },
  embedding: {
    model: process.env.EMBEDDING_MODEL!,
    dimensions: 1536,
    batchSize: 50,
  },
  database: {
    url: process.env.DATABASE_URL!,
  },
  knowledge: {
    dir: "knowledge",
    // Each chunk has at most 1000 characters; 200 of them repeat in the next chunk
    chunkSize: 1000,
    chunkOverlap: 200,
    search: {
      candidates: 20,
      limit: 5,
      minSimilarity: 0.15,
    },
  },
};
