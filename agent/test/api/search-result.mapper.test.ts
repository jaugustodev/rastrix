import { describe, expect, it } from "vitest";
import { toSearchResultResponse } from "../../src/api/mappers/search-result.mapper.ts";
import { Chunk } from "../../src/domain/knowledge/chunk.entity.ts";
import { SearchResult } from "../../src/domain/knowledge/search-result.entity.ts";

const chunk = Chunk.create({ documentId: "postmortems/disk.md", content: "The disk filled up.", position: 2 });

describe("toSearchResultResponse", () => {
  it("flattens the chunk and keeps the score and the similarity", () => {
    const result = SearchResult.create({ chunk, score: 0.0328, similarity: 0.41 });

    expect(toSearchResultResponse(result)).toEqual({
      documentId: "postmortems/disk.md",
      position: 2,
      score: 0.0328,
      similarity: 0.41,
      content: "The disk filled up.",
    });
  });

  it("keeps a null similarity in the JSON when only the word search found the chunk", () => {
    const result = SearchResult.create({ chunk, score: 0.0164, similarity: null });

    expect(JSON.parse(JSON.stringify(toSearchResultResponse(result)))).toMatchObject({ similarity: null });
  });
});
