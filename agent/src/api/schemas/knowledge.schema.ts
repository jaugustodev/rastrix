import { z } from "zod";

export const searchKnowledgeSchema = z.object({
  text: z.string().trim().min(1).max(10_000),
});
