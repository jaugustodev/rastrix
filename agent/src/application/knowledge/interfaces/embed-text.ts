export interface EmbedText {
  execute(text: string): Promise<number[]>;
}
