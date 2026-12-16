import type { Chunk } from "../chunk.entity.ts";

export interface KeywordSearchRepository {
  searchByWords(text: string, limit: number): Promise<Chunk[]>;
}
