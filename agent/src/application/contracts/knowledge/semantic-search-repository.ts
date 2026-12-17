import type { SimilarChunk } from "../../../domain/contracts/knowledge/similar-chunk.ts";

export interface SemanticSearchRepository {
  searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]>;
}
