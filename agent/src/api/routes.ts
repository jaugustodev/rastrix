import { Router } from "express";
import type { Request, Response } from "express";
import { Scalar } from "@scalar/express-api-reference";
import type { ChatController } from "./controllers/chat.controller.ts";
import type { EmbeddingController } from "./controllers/embedding.controller.ts";
import { openApiDocument } from "./docs/openapi.ts";

export function createRouter(
  chatController: ChatController,
  embeddingController: EmbeddingController,
): Router {
  const router = Router();

  router.post("/chat", chatController.send);
  router.post("/embeddings", embeddingController.create);

  router.get("/openapi.json", (_req: Request, res: Response) => {
    res.json(openApiDocument);
  });

  router.use("/docs", Scalar({ url: "/openapi.json" }));

  return router;
}