import express from "express";
import router from "./routes.ts";
import { notFound } from "./middlewares/not-found.middleware.ts";
import { createErrorHandler } from "./middlewares/error-handler.middleware.ts";
import { logger } from "../infra/observability/logger.ts";

export const app = express();

app.use(express.json());
app.use(router);
app.use(notFound);
app.use(createErrorHandler(logger));
