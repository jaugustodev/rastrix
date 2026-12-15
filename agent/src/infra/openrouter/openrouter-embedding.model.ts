import type { OpenRouter } from "@openrouter/sdk";
import type {
  CreateEmbeddingsResponse,
  CreateEmbeddingsResponseBody,
} from "@openrouter/sdk/models/operations";
import type { EmbeddingModel } from "../../domain/knowledge/embedding-model.ts";
import { EmbeddingModelError } from "../../domain/knowledge/knowledge.errors.ts";
import type { EmbeddingConfig } from "../../shared/config.ts";
import type { Logger } from "../../shared/logger.ts";
import { openRouterErrorMessage } from "./openrouter-error-message.ts";

export class OpenRouterEmbeddingModel implements EmbeddingModel {
  constructor(
    private readonly client: OpenRouter,
    private readonly config: EmbeddingConfig,
    private readonly logger: Logger,
  ) {}

  async embed(texts: string[]): Promise<number[][]> {
    const vectors: number[][] = [];

    // Send the texts in small groups ("batches") of batchSize texts, one request per group,
    // instead of all of them in one huge request that the provider could refuse or time out.
    // Example with 120 texts and batchSize = 50, the loop runs 3 times:
    //   start = 0   -> texts 0 to 49    (50 texts, 1st request)
    //   start = 50  -> texts 50 to 99   (50 texts, 2nd request)
    //   start = 100 -> texts 100 to 119 (the last 20, 3rd request)
    // Each group waits for the previous one (await), so the vectors stay in the same order
    // as the texts: vectors[i] is the embedding of texts[i].
    for (let start = 0; start < texts.length; start += this.config.batchSize) {
      const batch = texts.slice(start, start + this.config.batchSize);
      vectors.push(...(await this.#embedBatch(batch)));
    }

    return vectors;
  }

  async #embedBatch(texts: string[]): Promise<number[][]> {
    const response = await this.#send(texts);
    if (typeof response === "string") {
      throw new EmbeddingModelError("OpenRouter returned text instead of embeddings");
    }

    this.#logUsage(response, texts.length);

    if (response.data.length !== texts.length) {
      throw new EmbeddingModelError(
        `Asked for ${texts.length} embeddings, OpenRouter returned ${response.data.length}`,
      );
    }

    return [...response.data]
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
      .map((item) => this.#toVector(item.embedding));
  }

  #toVector(embedding: number[] | string): number[] {
    if (typeof embedding === "string") {
      throw new EmbeddingModelError("OpenRouter returned the embedding as base64 instead of numbers");
    }
    
    if (embedding.length !== this.config.dimensions) {
      throw new EmbeddingModelError(
        `The model returned ${embedding.length} dimensions, but the database expects ${this.config.dimensions}. ` +
          "Check EMBEDDING_MODEL in agent/.env.",
      );
    }
    return embedding;
  }

  async #send(texts: string[]): Promise<CreateEmbeddingsResponse> {
    try {
      return await this.client.embeddings.generate(
        {
          requestBody: {
            model: this.config.model,
            input: texts,
            encodingFormat: "float",
          },
        },
        {
          retryCodes: ["429", "5XX"],
          timeoutMs: 60_000,
        },
      );
    } catch (error) {
      throw new EmbeddingModelError(openRouterErrorMessage(error));
    }
  }

  #logUsage(response: CreateEmbeddingsResponseBody, texts: number): void {
    const usage = response.usage;
    if (!usage) {
      return;
    }

    this.logger.info(
      {
        model: response.model,
        texts,
        promptTokens: usage.promptTokens,
        costUsd: usage.cost ?? 0,
      },
      "OpenRouter embeddings usage",
    );
  }
}