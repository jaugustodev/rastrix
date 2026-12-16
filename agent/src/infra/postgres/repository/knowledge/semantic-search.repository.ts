import type { Pool } from "pg";
import type { SemanticSearchRepository } from "../../../../application/knowledge/interfaces/semantic-search-repository.ts";
import { KnowledgeRepositoryError } from "../../../../domain/knowledge/knowledge.errors.ts";
import { type ChunkRow, toChunk } from "../../mappers/chunk-row.mapper.ts";
import type { SimilarChunk } from "../../../../domain/knowledge/reciprocal-rank-fusion.ts";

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

type SimilarChunkRow = ChunkRow & { similarity: number };

export class PostgresSemanticSearchRepository implements SemanticSearchRepository {
  constructor(private readonly pool: Pool) {}

  async searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]> {
    const rows = await this.#query(embedding, limit, minSimilarity);

    return rows.map((row) => ({ chunk: toChunk(row), similarity: row.similarity }));
  }

  async #query(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunkRow[]> {
    try {
      const result = await this.pool.query<SimilarChunkRow>(SEARCH_BY_MEANING, [
        JSON.stringify(embedding),
        limit,
        minSimilarity,
      ]);
      return result.rows;
    } catch (error) {
      throw new KnowledgeRepositoryError("The knowledge base search by meaning failed", { cause: error });
    }
  }
}
