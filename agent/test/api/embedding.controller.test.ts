import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { EmbeddingController } from "../../src/api/controllers/embedding.controller.ts";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import { EmbeddingModelError } from "../../src/domain/knowledge/knowledge.errors.ts";

describe("EmbeddingController", () => {
  const embedText = { execute: vi.fn() };
  let app: express.Express;

  beforeEach(() => {
    vi.resetAllMocks();

    const controller = new EmbeddingController(embedText);

    app = express();
    app.use(express.json());
    app.post("/embeddings", controller.create);
    app.use(createErrorHandler({ info: vi.fn(), error: vi.fn() }));
  });

  it("passes the trimmed text to the use case and returns the embedding", async () => {
    embedText.execute.mockResolvedValue([0.1, 0.2, 0.3]);

    const res = await request(app)
      .post("/embeddings")
      .send({ text: "  The pod ran out of memory  " });

    expect(embedText.execute).toHaveBeenCalledWith("The pod ran out of memory");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ dimensions: 3, embedding: [0.1, 0.2, 0.3] });
  });

  it("returns 400 when text is missing", async () => {
    const res = await request(app).post("/embeddings").send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid request");
    expect(embedText.execute).not.toHaveBeenCalled();
  });

  it("returns 400 when text is only spaces", async () => {
    const res = await request(app).post("/embeddings").send({ text: "   " });

    expect(res.status).toBe(400);
    expect(embedText.execute).not.toHaveBeenCalled();
  });

  it("returns 502 when the embedding model fails", async () => {
    embedText.execute.mockRejectedValue(new EmbeddingModelError("Insufficient credits"));

    const res = await request(app).post("/embeddings").send({ text: "Hi" });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: "Insufficient credits" });
  });
});
