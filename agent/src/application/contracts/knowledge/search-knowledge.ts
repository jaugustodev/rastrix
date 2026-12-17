import type { SearchResult } from "../../../domain/knowledge/search-result.entity.ts";

export interface SearchKnowledge {
  execute(text: string): Promise<SearchResult[]>;
}
