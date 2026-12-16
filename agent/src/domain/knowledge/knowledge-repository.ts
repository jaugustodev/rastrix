import type { Chunk } from "./chunk.entity.ts";
import type { KnowledgeDocument } from "./knowledge-document.entity.ts";

export interface SimilarChunk {
  chunk: Chunk;
  similarity: number;
}

export interface KnowledgeRepository {
  replaceAll(documents: KnowledgeDocument[], chunks: Chunk[], embeddings: number[][]): Promise<void>;
  searchByMeaning(embedding: number[], limit: number, minSimilarity: number): Promise<SimilarChunk[]>;
  searchByWords(text: string, limit: number): Promise<Chunk[]>;
}
