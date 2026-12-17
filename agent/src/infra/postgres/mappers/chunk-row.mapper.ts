import { Chunk } from "../../../domain/knowledge/chunk.entity.ts";
import type { ChunkRow } from "../../contracts/postgres/chunk-row.ts";

export function toChunk(row: ChunkRow): Chunk {
  return Chunk.create({ documentId: row.document_id, position: row.position, content: row.content });
}
