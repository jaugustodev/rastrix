export interface ChunkRow {
  document_id: string;
  position: number;
  content: string;
}

export interface SimilarChunkRow extends ChunkRow {
  similarity: number;
}

export interface ChunkWithEmbeddingRow extends ChunkRow {
  embedding: number[];
}
