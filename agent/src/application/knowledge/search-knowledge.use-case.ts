import { EmbeddingModelError } from "../../domain/knowledge/knowledge.errors.ts";
import { reciprocalRankFusion } from "../../domain/knowledge/reciprocal-rank-fusion.ts";
import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import type { EmbeddingModel } from "../contracts/knowledge/embedding-model.ts";
import type { KeywordSearchRepository } from "../contracts/knowledge/keyword-search-repository.ts";
import type { SearchConfig } from "../contracts/knowledge/search-config.ts";
import type { SearchKnowledge } from "../contracts/knowledge/search-knowledge.ts";
import type { SemanticSearchRepository } from "../contracts/knowledge/semantic-search-repository.ts";

export class SearchKnowledgeUseCase implements SearchKnowledge {
  constructor(
    private readonly embeddingModel: EmbeddingModel,
    private readonly semanticSearch: SemanticSearchRepository,
    private readonly keywordSearch: KeywordSearchRepository,
    private readonly config: SearchConfig,
  ) {}

  async execute(text: string): Promise<SearchResult[]> {
    const { candidates, limit, minSimilarity } = this.config;

    const [embedding]: number[][] = await this.embeddingModel.embed([text]);
    if (embedding === undefined) {
      throw new EmbeddingModelError("The embedding model returned no embedding");
    }

    const [byMeaning, byWords] = await Promise.all([
      this.semanticSearch.searchByMeaning(embedding, candidates, minSimilarity),
      this.keywordSearch.searchByWords(text, candidates),
    ]);

    return reciprocalRankFusion(byMeaning, byWords).slice(0, limit);
  }
}
