import type { Express } from "express";
import { createRouter } from "./api/routes.ts";
import { createApp } from "./api/app.ts";

export interface Container {
  app: Express;
}

export function createContainer(): Container {
  const app = createApp(createRouter());

  return { app };
}