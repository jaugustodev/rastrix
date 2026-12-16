import type { Request, Response } from "express";
import { z } from "zod";
import type { EmbedText } from "../../application/knowledge/interfaces/embed-text.ts";
import { createEmbeddingSchema } from "../schemas/embedding.schema.ts";

export class EmbeddingController {
  constructor(private readonly embedTextUseCase: EmbedText) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const result = createEmbeddingSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const embedding: number[] = await this.embedTextUseCase.execute(result.data.text);
    res.json({ dimensions: embedding.length, embedding });
  };
}
