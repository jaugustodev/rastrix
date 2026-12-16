import type { Request, Response } from "express";
import { z } from "zod";
import type { SearchKnowledge } from "../../application/knowledge/knowledge.use-cases.ts";
import type { SearchResult } from "../../domain/knowledge/search-result.entity.ts";
import { toSearchResultResponse } from "../../shared/mappers/search-result.mapper.ts";
import { searchKnowledgeSchema } from "../schemas/knowledge.schema.ts";

export class KnowledgeController {
  constructor(private readonly searchKnowledgeUseCase: SearchKnowledge) {}

  search = async (req: Request, res: Response): Promise<void> => {
    const result = searchKnowledgeSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const results: SearchResult[] = await this.searchKnowledgeUseCase.execute(result.data.text);
    res.json({ results: results.map(toSearchResultResponse) });
  };
}
