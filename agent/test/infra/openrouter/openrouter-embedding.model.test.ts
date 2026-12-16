import type { OpenRouter } from "@openrouter/sdk";
import { OpenRouterError } from "@openrouter/sdk/models/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmbeddingModelError } from "../../../src/domain/knowledge/knowledge.errors.ts";
import { OpenRouterEmbeddingModel } from "../../../src/infra/openrouter/openrouter-embedding.model.ts";
import type { EmbeddingConfig } from "../../../src/shared/config.ts";
import type { Logger } from "../../../src/shared/logger.ts";

const testConfig: EmbeddingConfig = {
  model: "openai/text-embedding-3-small",
  dimensions: 3,
  batchSize: 2,
};

function embeddingsFor(texts: string[], usage?: object) {
  return {
    object: "list",
    model: "openai/text-embedding-3-small",
    data: texts.map((_, index) => ({ object: "embedding", index, embedding: [index, index, index] })),
    usage,
  };
}

function httpError(statusCode: number, message: string) {
  return new OpenRouterError(message, {
    response: new Response("", { status: statusCode }),
    request: new Request("https://openrouter.ai/api/v1/embeddings"),
    body: "",
  });
}

describe("OpenRouterEmbeddingModel", () => {
  const generate = vi.fn();
  const fakeClient = { embeddings: { generate } } as unknown as OpenRouter;
  const logger = { info: vi.fn(), error: vi.fn() };
  let embeddingModel: OpenRouterEmbeddingModel;

  beforeEach(() => {
    vi.resetAllMocks();
    embeddingModel = new OpenRouterEmbeddingModel(fakeClient, testConfig, logger as unknown as Logger);
  });

  it("sends the model and the texts, asking for numbers", async () => {
    generate.mockResolvedValue(embeddingsFor(["disk full"]));

    await embeddingModel.embed(["disk full"]);

    expect(generate).toHaveBeenCalledWith(
      {
        requestBody: {
          model: "openai/text-embedding-3-small",
          input: ["disk full"],
          encodingFormat: "float",
        },
      },
      { retryCodes: ["429", "5XX"], timeoutMs: 60_000 },
    );
  });

  it("returns one vector per text", async () => {
    generate.mockResolvedValue(embeddingsFor(["a", "b"]));

    const vectors = await embeddingModel.embed(["a", "b"]);

    expect(vectors).toEqual([
      [0, 0, 0],
      [1, 1, 1],
    ]);
  });

  it("sends the texts in batches and keeps their order", async () => {
    generate.mockImplementation(async ({ requestBody }) => embeddingsFor(requestBody.input));

    const vectors = await embeddingModel.embed(["a", "b", "c"]);

    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate.mock.calls[0]?.[0].requestBody.input).toEqual(["a", "b"]);
    expect(generate.mock.calls[1]?.[0].requestBody.input).toEqual(["c"]);
    expect(vectors).toEqual([
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ]);
  });

  it("puts the vectors back in the texts' order when OpenRouter answers out of order", async () => {
    generate.mockResolvedValue({
      ...embeddingsFor(["a", "b"]),
      data: [
        { object: "embedding", index: 1, embedding: [1, 1, 1] },
        { object: "embedding", index: 0, embedding: [0, 0, 0] },
      ],
    });

    const vectors = await embeddingModel.embed(["a", "b"]);

    expect(vectors).toEqual([
      [0, 0, 0],
      [1, 1, 1],
    ]);
  });

  it("calls nothing when there are no texts", async () => {
    const vectors = await embeddingModel.embed([]);

    expect(vectors).toEqual([]);
    expect(generate).not.toHaveBeenCalled();
  });

  it("explains when the model returns vectors of another size", async () => {
    generate.mockResolvedValue({
      ...embeddingsFor(["a"]),
      data: [{ object: "embedding", index: 0, embedding: [1, 2, 3, 4] }],
    });

    await expect(embeddingModel.embed(["a"])).rejects.toThrow(
      new EmbeddingModelError(
        "The model returned 4 dimensions, but the database expects 3. Check EMBEDDING_MODEL in agent/.env.",
      ),
    );
  });

  it("fails when OpenRouter returns fewer vectors than texts", async () => {
    generate.mockResolvedValue(embeddingsFor(["a"]));

    await expect(embeddingModel.embed(["a", "b"])).rejects.toThrow(
      "Asked for 2 embeddings, OpenRouter returned 1",
    );
  });

  it("fails when the embedding comes as base64", async () => {
    generate.mockResolvedValue({
      ...embeddingsFor(["a"]),
      data: [{ object: "embedding", index: 0, embedding: "AAAA" }],
    });

    await expect(embeddingModel.embed(["a"])).rejects.toThrow(
      "OpenRouter returned the embedding as base64 instead of numbers",
    );
  });

  it("fails when OpenRouter returns text instead of embeddings", async () => {
    generate.mockResolvedValue("<html>error</html>");

    await expect(embeddingModel.embed(["a"])).rejects.toThrow(
      "OpenRouter returned text instead of embeddings",
    );
  });

  it("tells the user to add credits when OpenRouter answers 402", async () => {
    generate.mockRejectedValue(httpError(402, "Insufficient credits"));

    const result = embeddingModel.embed(["a"]);

    await expect(result).rejects.toBeInstanceOf(EmbeddingModelError);
    await expect(result).rejects.toThrow(
      "Your OpenRouter account has no credits left. Add credits at https://openrouter.ai/settings/credits.",
    );
  });

  it("tells the user to check the key when OpenRouter answers 401", async () => {
    generate.mockRejectedValue(httpError(401, "No auth credentials found"));

    await expect(embeddingModel.embed(["a"])).rejects.toThrow(
      "Invalid OpenRouter API key. Check OPENROUTER_API_KEY in agent/.env.",
    );
  });

  it("keeps OpenRouter's order when the vectors come without an index", async () => {
    generate.mockResolvedValue({
      object: "list",
      model: "openai/text-embedding-3-small",
      data: [
        { object: "embedding", embedding: [1, 1, 1] },
        { object: "embedding", embedding: [2, 2, 2] },
      ],
    });

    expect(await embeddingModel.embed(["a", "b"])).toEqual([[1, 1, 1], [2, 2, 2]]);
  });

  it("logs a cost of 0 when OpenRouter sends no cost", async () => {
    generate.mockResolvedValue(embeddingsFor(["a"], { promptTokens: 3, totalTokens: 3 }));

    await embeddingModel.embed(["a"]);

    expect(logger.info).toHaveBeenCalledWith(
      { model: "openai/text-embedding-3-small", texts: 1, promptTokens: 3, costUsd: 0 },
      "OpenRouter embeddings usage",
    );
  });

  it("logs the model, the number of texts, the tokens and the cost of each request", async () => {
    generate.mockResolvedValue(embeddingsFor(["a", "b"], { promptTokens: 12, totalTokens: 12, cost: 0.00000024 }));

    await embeddingModel.embed(["a", "b"]);

    expect(logger.info).toHaveBeenCalledWith(
      { model: "openai/text-embedding-3-small", texts: 2, promptTokens: 12, costUsd: 0.00000024 },
      "OpenRouter embeddings usage",
    );
  });
});