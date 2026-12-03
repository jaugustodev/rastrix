import express from "express";
import type { Express, Router } from "express";
import { notFound } from "./middlewares/not-found.middleware.ts";
import { createErrorHandler, type ErrorLogger } from "./middlewares/error-handler.middleware.ts";

export function createApp(router: Router, logger: ErrorLogger): Express {
  const app = express();

  app.use(express.json());
  app.use(router);
  app.use(notFound);
  app.use(createErrorHandler(logger));

  return app;
}
