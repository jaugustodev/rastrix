import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmbedTextUseCase } from "../../../src/application/knowledge/embed-text.use-case.ts";
import { EmbeddingModelError } from "../../../src/domain/knowledge/knowledge.errors.ts";

describe("EmbedTextUseCase", () => {
  const embeddingModel = { embed: vi.fn() };
  let useCase: EmbedTextUseCase;

  beforeEach(() => {
    vi.resetAllMocks();
    useCase = new EmbedTextUseCase(embeddingModel);
  });

  it("sends the text to the embedding model and returns its embedding", async () => {
    embeddingModel.embed.mockResolvedValue([[0.1, 0.2, 0.3]]);

    const result = await useCase.execute("The pod ran out of memory");

    expect(embeddingModel.embed).toHaveBeenCalledWith(["The pod ran out of memory"]);
    expect(result).toEqual([0.1, 0.2, 0.3]);
  });

  it("throws EmbeddingModelError when the model returns no embedding", async () => {
    embeddingModel.embed.mockResolvedValue([]);

    await expect(useCase.execute("Hi")).rejects.toThrow(
      new EmbeddingModelError("The embedding model returned no embedding"),
    );
  });
});
