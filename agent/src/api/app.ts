import express from "express";
import type { Express, Router } from "express";

export function createApp(router: Router): Express {
  const app = express();

  app.use(express.json());
  app.use(router);

  return app;
}