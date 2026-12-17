import type { Chunk } from "../../../domain/knowledge/chunk.entity.ts";
import type { KnowledgeDocument } from "../../../domain/knowledge/knowledge-document.entity.ts";

export interface KnowledgeWriteRepository {
  replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void>;
}
