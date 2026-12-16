import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";

export interface SearchResultResponse {
  documentId: string;
  position: number;
  score: number;
  similarity: number | null;
  content: string;
}

export function toSearchResultResponse(result: SearchResult): SearchResultResponse {
  return {
    documentId: result.chunk.documentId,
    position: result.chunk.position,
    score: result.score,
    similarity: result.similarity,
    content: result.chunk.content,
  };
}
