import type { Pool } from "pg";
import type { Chunk } from "../../../../domain/knowledge/chunk.entity.ts";
import type { KeywordSearchRepository } from "../../../../domain/knowledge/repositories/keyword-search-repository.ts";
import { type ChunkRow, toChunk } from "../../../../shared/mappers/chunk-row.mapper.ts";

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
    const result = await this.pool.query<ChunkRow>(SEARCH_BY_WORDS, [text, limit]);

    return result.rows.map(toChunk);
  }
}
