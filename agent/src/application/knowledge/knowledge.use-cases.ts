import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";

export interface EmbedText {
  execute(text: string): Promise<number[]>;
}

export interface IngestDocumentsResult {
  documents: number;
  chunks: number;
}

export interface IngestDocuments {
  execute(): Promise<IngestDocumentsResult>;
}

export interface SearchKnowledge {
  execute(text: string): Promise<SearchResult[]>;
}
