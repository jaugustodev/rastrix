import type { Chunk } from "../chunk.entity.ts";

export interface SimilarChunk {
  chunk: Chunk;
  similarity: number;
}

export interface SemanticSearchRepository {
  searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]>;
}
