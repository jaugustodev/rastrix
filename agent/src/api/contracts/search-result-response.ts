export interface SearchResultResponse {
  documentId: string;
  position: number;
  score: number;
  similarity: number | null;
  content: string;
}
