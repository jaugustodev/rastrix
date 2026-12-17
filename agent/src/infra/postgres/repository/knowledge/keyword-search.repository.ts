import type { Pool } from "pg";
import type { KeywordSearchRepository } from "../../../../application/contracts/knowledge/keyword-search-repository.ts";
import type { Chunk } from "../../../../domain/knowledge/chunk.entity.ts";
import { KnowledgeRepositoryError } from "../../../../domain/knowledge/knowledge.errors.ts";
import type { ChunkRow } from "../../../contracts/postgres/chunk-row.ts";
import { toChunk } from "../../mappers/chunk-row.mapper.ts";

const SEARCH_BY_WORDS = `
  WITH question AS (
    SELECT replace(plainto_tsquery('english', $1)::text, ' & ', ' | ')::tsquery AS words
  )
  SELECT document_id, position, content
  FROM chunks, question
  WHERE search_text @@ words
  ORDER BY ts_rank(search_text, words) DESC, id
  LIMIT $2
`;

export class PostgresKeywordSearchRepository implements KeywordSearchRepository {
  constructor(private readonly pool: Pool) {}

  async searchByWords(text: string, limit: number): Promise<Chunk[]> {
    const rows = await this.#query(text, limit);

    return rows.map(toChunk);
  }

  async #query(text: string, limit: number): Promise<ChunkRow[]> {
    try {
      const result = await this.pool.query<ChunkRow>(SEARCH_BY_WORDS, [text, limit]);
      return result.rows;
    } catch (error) {
      throw new KnowledgeRepositoryError("The knowledge base search by words failed", { cause: error });
    }
  }
}
