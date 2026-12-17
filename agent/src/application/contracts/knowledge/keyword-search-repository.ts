import type { Chunk } from "../../../domain/knowledge/chunk.entity.ts";

export interface KeywordSearchRepository {
  searchByWords(text: string, limit: number): Promise<Chunk[]>;
}
