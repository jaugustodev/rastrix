import type { Chunk } from "../../knowledge/chunk.entity.ts";

export interface CreateSearchResultInput {
  chunk: Chunk;
  score: number;
  similarity: number | null;
}
