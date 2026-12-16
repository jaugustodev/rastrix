import { Chunk } from "../../../../domain/knowledge/chunk.entity.ts";

export interface ChunkRow {
  document_id: string;
  position: number;
  content: string;
}

export function toChunk(row: ChunkRow): Chunk {
  return Chunk.create({ documentId: row.document_id, position: row.position, content: row.content });
}
