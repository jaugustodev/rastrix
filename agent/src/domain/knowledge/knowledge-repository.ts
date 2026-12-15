import type { Chunk } from "./chunk.entity.ts";
import type { KnowledgeDocument } from "./knowledge-document.entity.ts";

export interface KnowledgeRepository {
  replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void>;
}