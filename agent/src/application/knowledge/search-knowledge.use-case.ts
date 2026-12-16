import type { KnowledgeRepository } from "../../domain/knowledge/knowledge-repository.ts";
import { reciprocalRankFusion } from "../../domain/knowledge/reciprocal-rank-fusion.ts";
import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import type { SearchConfig } from "../../shared/config.ts";
import type { EmbedText, SearchKnowledge } from "./knowledge.use-cases.ts";

export class SearchKnowledgeUseCase implements SearchKnowledge {
  constructor(
    private readonly embedText: EmbedText,
    private readonly repository: KnowledgeRepository,
    private readonly config: SearchConfig,
  ) {}

  async execute(text: string): Promise<SearchResult[]> {
    const { candidates, limit, minSimilarity } = this.config;

    const embedding: number[] = await this.embedText.execute(text);

    const [byMeaning, byWords] = await Promise.all([
      this.repository.searchByMeaning(embedding, candidates, minSimilarity),
      this.repository.searchByWords(text, candidates),
    ]);

    return reciprocalRankFusion(byMeaning, byWords).slice(0, limit);
  }
}
