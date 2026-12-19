import type { Pool } from "pg";
import type { KnowledgeWriteRepository } from "../../../../application/contracts/knowledge/knowledge-write-repository.ts";
import type { Chunk } from "../../../../domain/knowledge/chunk.entity.ts";
import type { KnowledgeDocument } from "../../../../domain/knowledge/knowledge-document.entity.ts";
import { KnowledgeRepositoryError } from "../../../../domain/knowledge/knowledge.errors.ts";
import { toChunkWithEmbeddingRow } from "../../mappers/chunk-row.mapper.ts";
import { toDocumentRow } from "../../mappers/document-row.mapper.ts";

export class PostgresKnowledgeWriteRepository implements KnowledgeWriteRepository {
  constructor(private readonly pool: Pool) {}

  async replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void> {
    if (chunks.length !== embeddings.length) {
      throw new KnowledgeRepositoryError(
        `Got ${chunks.length} chunks but ${embeddings.length} embeddings: each chunk needs exactly one`,
      );
    }

    const documentRows = documents.map(toDocumentRow);
    const chunkRows = chunks.map((chunk, index) => toChunkWithEmbeddingRow(chunk, embeddings[index]!));

    try {
      await this.pool.query("CALL replace_knowledge_base($1, $2)", [
        JSON.stringify(documentRows),
        JSON.stringify(chunkRows),
      ]);
    } catch (error) {
      throw new KnowledgeRepositoryError("Saving the knowledge base failed", { cause: error });
    }
  }
}
