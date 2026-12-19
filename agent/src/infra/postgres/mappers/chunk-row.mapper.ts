import { Chunk } from "../../../domain/knowledge/chunk.entity.ts";
import type { ChunkRow, ChunkWithEmbeddingRow } from "../../contracts/postgres/chunk-row.ts";

export function toChunk(row: ChunkRow): Chunk {
  return Chunk.create({ documentId: row.document_id, position: row.position, content: row.content });
}

export function toChunkWithEmbeddingRow(chunk: Chunk, embedding: number[]): ChunkWithEmbeddingRow {
  return {
    document_id: chunk.documentId,
    position: chunk.position,
    content: chunk.content,
    embedding,
  };
}
