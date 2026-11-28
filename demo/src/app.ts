import express from "express";
import type { NextFunction, Request, Response } from "express";
import { Scalar } from "@scalar/express-api-reference";
import { openApiDocument } from "./openapi.js";

export const app = express();

app.use(express.json());

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.get("/openapi.json", (_req: Request, res: Response) => {
  res.json(openApiDocument);
});

app.use("/docs", Scalar({ url: "/openapi.json" }));

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});