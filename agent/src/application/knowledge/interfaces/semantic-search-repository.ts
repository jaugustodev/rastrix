import type { SimilarChunk } from "../../../domain/knowledge/reciprocal-rank-fusion.ts";

export interface SemanticSearchRepository {
  searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]>;
}
