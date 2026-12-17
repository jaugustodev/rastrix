import { Router } from "express";
import type { Request, Response } from "express";
import { Scalar } from "@scalar/express-api-reference";
import type { ChatController } from "./controllers/chat.controller.ts";
import { openApiDocument } from "./docs/openapi.ts";

export function createRouter(chatController: ChatController): Router {
  const router = Router();

  router.post("/chat", chatController.send);

  router.get("/openapi.json", (_req: Request, res: Response) => {
    res.json(openApiDocument);
  });

  router.use("/docs", Scalar({ url: "/openapi.json" }));

  return router;
}
