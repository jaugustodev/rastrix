import { reciprocalRankFusion } from "../../domain/knowledge/reciprocal-rank-fusion.ts";
import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import type { EmbedText } from "./interfaces/embed-text.ts";
import type { KeywordSearchRepository } from "./interfaces/keyword-search-repository.ts";
import type { SearchConfig } from "./interfaces/search-config.ts";
import type { SearchKnowledge } from "./interfaces/search-knowledge.ts";
import type { SemanticSearchRepository } from "./interfaces/semantic-search-repository.ts";

export class SearchKnowledgeUseCase implements SearchKnowledge {
  constructor(
    private readonly embedText: EmbedText,
    private readonly semanticSearch: SemanticSearchRepository,
    private readonly keywordSearch: KeywordSearchRepository,
    private readonly config: SearchConfig,
  ) {}

  async execute(text: string): Promise<SearchResult[]> {
    const { candidates, limit, minSimilarity } = this.config;

    const embedding: number[] = await this.embedText.execute(text);

    const [byMeaning, byWords] = await Promise.all([
      this.semanticSearch.searchByMeaning(embedding, candidates, minSimilarity),
      this.keywordSearch.searchByWords(text, candidates),
    ]);

    return reciprocalRankFusion(byMeaning, byWords).slice(0, limit);
  }
}
