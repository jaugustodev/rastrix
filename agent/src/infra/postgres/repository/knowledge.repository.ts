import type { Pool } from "pg";
import type { KnowledgeRepository, SimilarChunk } from "../../../domain/knowledge/knowledge-repository.ts";
import type { KnowledgeDocument } from "../../../domain/knowledge/knowledge-document.entity.ts";
import { Chunk } from "../../../domain/knowledge/chunk.entity.ts";
import { KnowledgeRepositoryError } from "../../../domain/knowledge/knowledge.errors.ts";

interface ChunkRow {
  document_id: string;
  position: number;
  content: string;
}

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

export class PostgresKnowledgeRepository implements KnowledgeRepository {
  constructor(private readonly pool: Pool) {}

  async replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void> {
    if (chunks.length !== embeddings.length) {
      throw new KnowledgeRepositoryError(
        `Got ${chunks.length} chunks but ${embeddings.length} embeddings: each chunk needs exactly one`,
      );
    }

    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");

      await client.query("DELETE FROM documents");

      for (const document of documents) {
        await client.query(
          "INSERT INTO documents (id, type, title) VALUES ($1, $2, $3)",
          [document.id, document.type, document.title],
        );
      }

      for (const [index, chunk] of chunks.entries()) {
        await client.query(
          "INSERT INTO chunks (document_id, position, content, embedding) VALUES ($1, $2, $3, $4)",
          [chunk.documentId, chunk.position, chunk.content, JSON.stringify(embeddings[index])],
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]> {
    const result = await this.pool.query<ChunkRow & { similarity: number }>(SEARCH_BY_MEANING, [
      JSON.stringify(embedding),
      limit,
      minSimilarity,
    ]);

    return result.rows.map((row) => ({ chunk: this.#toChunk(row), similarity: row.similarity }));
  }

  async searchByWords(text: string, limit: number): Promise<Chunk[]> {
    const result = await this.pool.query<ChunkRow>(SEARCH_BY_WORDS, [text, limit]);

    return result.rows.map((row) => this.#toChunk(row));
  }

  #toChunk(row: ChunkRow): Chunk {
    return Chunk.create({ documentId: row.document_id, position: row.position, content: row.content });
  }
}
