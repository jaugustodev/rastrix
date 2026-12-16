import type { Chunk } from "./chunk.entity.ts";
import type { SimilarChunk } from "./repositories/semantic-search-repository.ts";
import { SearchResult } from "./search-result.entity.ts";

const K = 60;

export function reciprocalRankFusion(byMeaning: SimilarChunk[], byWords: Chunk[]): SearchResult[] {
  const results = new Map<string, SearchResult>();

  for (const [index, { chunk, similarity }] of byMeaning.entries()) {
    results.set(chunk.id, SearchResult.create({ chunk, similarity, score: points(index) }));
  }

  for (const [index, chunk] of byWords.entries()) {
    const found = results.get(chunk.id);
    results.set(
      chunk.id,
      SearchResult.create({
        chunk,
        similarity: found?.similarity ?? null,
        score: (found?.score ?? 0) + points(index),
      }),
    );
  }

  return [...results.values()].sort((a, b) => b.score - a.score);
}

function points(index: number): number {
  return 1 / (K + index + 1);
}
