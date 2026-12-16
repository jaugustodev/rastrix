import { EmbeddingModelError } from "../../domain/knowledge/knowledge.errors.ts";
import type { EmbedText } from "./interfaces/embed-text.ts";
import type { EmbeddingModel } from "./interfaces/embedding-model.ts";

export class EmbedTextUseCase implements EmbedText {
  constructor(private readonly embeddingModel: EmbeddingModel) {}

  async execute(text: string): Promise<number[]> {
    const [embedding]: number[][] = await this.embeddingModel.embed([text]);
    if (embedding === undefined) {
      throw new EmbeddingModelError("The embedding model returned no embedding");
    }

    return embedding;
  }
}
