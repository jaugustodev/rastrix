import express from "express";
import type { Express, Router } from "express";
import { notFound } from "./middlewares/not-found.middleware.ts";
import type { Logger } from "../shared/logger.ts";
import { createErrorHandler } from "./middlewares/error-handler.middleware.ts";

export function createApp(router: Router, logger: Logger): Express {
  const app = express();

  app.use(express.json({ limit: "40mb" }));
  app.use(router);
  app.use(notFound);
  app.use(createErrorHandler(logger));

  return app;
}
