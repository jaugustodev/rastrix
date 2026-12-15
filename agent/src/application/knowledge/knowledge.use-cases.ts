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