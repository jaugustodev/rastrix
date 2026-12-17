import type { Chunk } from "../../knowledge/chunk.entity.ts";

export interface SimilarChunk {
  chunk: Chunk;
  similarity: number;
}
