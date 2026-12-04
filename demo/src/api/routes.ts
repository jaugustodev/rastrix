import { Router } from "express";
import type { Request, Response } from "express";
import { Scalar } from "@scalar/express-api-reference";
import { getHealth } from "./controllers/health.controller.ts";
import type { NotificationController } from "./controllers/notification.controller.ts";
import { openApiDocument } from "./docs/openapi.ts";

export function createRouter(notificationController: NotificationController): Router {
  const router = Router();

  router.get("/health", getHealth);

  router.post("/notifications", notificationController.send);
  router.get("/notifications", notificationController.list);
  router.get("/notifications/:id", notificationController.getById);

  router.get("/openapi.json", (_req: Request, res: Response) => {
    res.json(openApiDocument);
  });

  router.use("/docs", Scalar({ url: "/openapi.json" }));

  return router;
}
