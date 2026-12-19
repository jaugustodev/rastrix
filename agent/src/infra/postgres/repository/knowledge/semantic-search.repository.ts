import type { Pool } from "pg";
import type { SemanticSearchRepository } from "../../../../application/contracts/knowledge/semantic-search-repository.ts";
import type { SimilarChunk } from "../../../../domain/contracts/knowledge/similar-chunk.ts";
import { KnowledgeRepositoryError } from "../../../../domain/knowledge/knowledge.errors.ts";
import type { SimilarChunkRow } from "../../../contracts/postgres/chunk-row.ts";
import { toChunk } from "../../mappers/chunk-row.mapper.ts";

export class PostgresSemanticSearchRepository implements SemanticSearchRepository {
  constructor(private readonly pool: Pool) {}

  async searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]> {
    const rows = await this.#query(embedding, limit, minSimilarity);

    return rows.map((row) => ({ chunk: toChunk(row), similarity: row.similarity }));
  }

  async #query(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunkRow[]> {
    try {
      const result = await this.pool.query<SimilarChunkRow>("SELECT * FROM search_chunks_by_meaning($1, $2, $3)", [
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
