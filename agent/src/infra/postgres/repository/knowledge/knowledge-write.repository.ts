import type { Pool } from "pg";
import type { KnowledgeWriteRepository } from "../../../../application/knowledge/interfaces/knowledge-write-repository.ts";
import type { Chunk } from "../../../../domain/knowledge/chunk.entity.ts";
import type { KnowledgeDocument } from "../../../../domain/knowledge/knowledge-document.entity.ts";
import { KnowledgeRepositoryError } from "../../../../domain/knowledge/knowledge.errors.ts";

export class PostgresKnowledgeWriteRepository implements KnowledgeWriteRepository {
  constructor(private readonly pool: Pool) {}

  async replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void> {
    if (chunks.length !== embeddings.length) {
      throw new KnowledgeRepositoryError(
        `Got ${chunks.length} chunks but ${embeddings.length} embeddings: each chunk needs exactly one`,
      );
    }

    try {
      await this.#replace(documents, chunks, embeddings);
    } catch (error) {
      throw new KnowledgeRepositoryError("Saving the knowledge base failed", { cause: error });
    }
  }

  async #replace(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void> {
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
}
