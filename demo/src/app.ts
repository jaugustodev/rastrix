import express from "express";
import router from "./routes/index.ts";
import { errorHandler } from "./middlewares/error-handler.middleware.ts";
import { notFound } from "./middlewares/not-found.middleware.ts";

export const app = express();

app.use(express.json());
app.use(router);
app.use(notFound);
app.use(errorHandler);
