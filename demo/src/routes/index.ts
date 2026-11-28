import { Router } from "express";
import type { Request, Response } from "express";
import { Scalar } from "@scalar/express-api-reference";
import { getHealth } from "../controllers/health.controller.ts";
import { openApiDocument } from "../docs/openapi.ts";

const router = Router();

router.get("/health", getHealth);

router.get("/openapi.json", (_req: Request, res: Response) => {
  res.json(openApiDocument);
});

router.use("/docs", Scalar({ url: "/openapi.json" }));

export default router;
