export interface EmbeddingModel {
  embed(texts: string[]): Promise<number[][]>;
}
