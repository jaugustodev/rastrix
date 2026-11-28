import express from "express";
import type { NextFunction, Request, Response } from "express";
import router from "./routes/index.js";
import { logger } from "./infra/monitoring/logger.js";

export const app = express();

app.use(express.json());

app.use(router);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err }, "Unhandled error");
  res.status(500).json({ error: "Internal server error" });
});
