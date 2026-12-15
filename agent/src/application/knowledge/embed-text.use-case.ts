import type { EmbeddingModel } from "../../domain/knowledge/embedding-model.ts";
import { EmbeddingModelError } from "../../domain/knowledge/knowledge.errors.ts";
import type { EmbedText } from "./knowledge.use-cases.ts";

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
