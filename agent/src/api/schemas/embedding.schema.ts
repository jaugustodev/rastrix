import { z } from "zod";

export const createEmbeddingSchema = z.object({
  text: z.string().trim().min(1).max(10_000),
});
