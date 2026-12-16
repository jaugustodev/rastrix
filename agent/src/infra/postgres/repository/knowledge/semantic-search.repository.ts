import type { Pool } from "pg";
import type {
  SemanticSearchRepository,
  SimilarChunk,
} from "../../../../domain/knowledge/repositories/semantic-search-repository.ts";
import { type ChunkRow, toChunk } from "../../../../shared/mappers/chunk-row.mapper.ts";

const SEARCH_BY_MEANING = `
  WITH nearest AS MATERIALIZED (
    SELECT document_id, position, content, embedding <=> $1 AS distance
    FROM chunks
    ORDER BY distance
    LIMIT $2
  )
  SELECT document_id, position, content, 1 - distance AS similarity
  FROM nearest
  WHERE 1 - distance >= $3
  ORDER BY distance
`;

export class PostgresSemanticSearchRepository implements SemanticSearchRepository {
  constructor(private readonly pool: Pool) {}

  async searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]> {
    const result = await this.pool.query<ChunkRow & { similarity: number }>(SEARCH_BY_MEANING, [
      JSON.stringify(embedding),
      limit,
      minSimilarity,
    ]);

    return result.rows.map((row) => ({ chunk: toChunk(row), similarity: row.similarity }));
  }
}
