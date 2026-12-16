import type { Chunk } from "./chunk.entity.ts";

export interface CreateSearchResultInput {
  chunk: Chunk;
  score: number;
  similarity: number | null;
}

export class SearchResult {
  readonly chunk: Chunk;
  readonly score: number;
  readonly similarity: number | null;

  private constructor(input: CreateSearchResultInput) {
    this.chunk = input.chunk;
    this.score = input.score;
    this.similarity = input.similarity;
  }

  static create(input: CreateSearchResultInput): SearchResult {
    return new SearchResult(input);
  }
}
