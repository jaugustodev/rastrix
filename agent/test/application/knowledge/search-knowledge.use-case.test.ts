import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchKnowledgeUseCase } from "../../../src/application/knowledge/search-knowledge.use-case.ts";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { EmbeddingModelError } from "../../../src/domain/knowledge/knowledge.errors.ts";

const chunk = (position: number) =>
  Chunk.create({ documentId: "postmortems/postgres-down.md", content: `Part ${position}`, position });

describe("SearchKnowledgeUseCase", () => {
  const embeddingModel = { embed: vi.fn() };
  const semanticSearch = { searchByMeaning: vi.fn() };
  const keywordSearch = { searchByWords: vi.fn() };
  let useCase: SearchKnowledgeUseCase;

  beforeEach(() => {
    vi.resetAllMocks();
    embeddingModel.embed.mockResolvedValue([[0.1, 0.2]]);
    semanticSearch.searchByMeaning.mockResolvedValue([]);
    keywordSearch.searchByWords.mockResolvedValue([]);
    useCase = new SearchKnowledgeUseCase(embeddingModel, semanticSearch, keywordSearch, {
      candidates: 20,
      limit: 2,
      minSimilarity: 0.15,
    });
  });

  it("searches by meaning with the vector of the question, and by words with its text", async () => {
    await useCase.execute("connect ECONNREFUSED");

    expect(embeddingModel.embed).toHaveBeenCalledWith(["connect ECONNREFUSED"]);
    expect(semanticSearch.searchByMeaning).toHaveBeenCalledWith([0.1, 0.2], 20, 0.15);
    expect(keywordSearch.searchByWords).toHaveBeenCalledWith("connect ECONNREFUSED", 20);
  });

  it("joins both lists, with the chunk found by both first", async () => {
    semanticSearch.searchByMeaning.mockResolvedValue([
      { chunk: chunk(0), similarity: 0.5 },
      { chunk: chunk(1), similarity: 0.4 },
    ]);
    keywordSearch.searchByWords.mockResolvedValue([chunk(1)]);

    const results = await useCase.execute("connect ECONNREFUSED");

    expect(results.map((result) => result.chunk.position)).toEqual([1, 0]);
  });

  it("keeps only the best ones, up to the limit", async () => {
    keywordSearch.searchByWords.mockResolvedValue([chunk(0), chunk(1), chunk(2)]);

    const results = await useCase.execute("connect ECONNREFUSED");

    expect(results.map((result) => result.chunk.position)).toEqual([0, 1]);
  });

  it("does not search when the embedding model fails", async () => {
    embeddingModel.embed.mockRejectedValue(new EmbeddingModelError("OpenRouter is down"));

    await expect(useCase.execute("Hi")).rejects.toThrow(new EmbeddingModelError("OpenRouter is down"));

    expect(keywordSearch.searchByWords).not.toHaveBeenCalled();
  });

  it("fails when the embedding model returns no embedding", async () => {
    embeddingModel.embed.mockResolvedValue([]);

    await expect(useCase.execute("Hi")).rejects.toThrow(
      new EmbeddingModelError("The embedding model returned no embedding"),
    );

    expect(keywordSearch.searchByWords).not.toHaveBeenCalled();
  });
});
