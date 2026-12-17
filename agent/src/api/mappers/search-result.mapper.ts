import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import type { SearchResultResponse } from "../contracts/search-result-response.ts";

export function toSearchResultResponse(result: SearchResult): SearchResultResponse {
  return {
    documentId: result.chunk.documentId,
    position: result.chunk.position,
    score: result.score,
    similarity: result.similarity,
    content: result.chunk.content,
  };
}
