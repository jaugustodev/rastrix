import { beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { KnowledgeController } from "../../src/api/controllers/knowledge.controller.ts";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import { Chunk } from "../../src/domain/knowledge/chunk.entity.ts";
import { EmbeddingModelError } from "../../src/domain/knowledge/knowledge.errors.ts";
import { SearchResult } from "../../src/domain/knowledge/search-result.entity.ts";

describe("KnowledgeController", () => {
  const searchKnowledge = { execute: vi.fn() };
  let app: express.Express;

  beforeEach(() => {
    vi.resetAllMocks();

    const controller = new KnowledgeController(searchKnowledge);

    app = express();
    app.use(express.json());
    app.post("/knowledge/search", controller.search);
    app.use(createErrorHandler({ info: vi.fn(), error: vi.fn() }));
  });

  it("passes the trimmed text to the use case and returns the chunks found", async () => {
    const chunk = Chunk.create({ documentId: "postmortems/disk.md", content: "The disk filled up.", position: 2 });
    searchKnowledge.execute.mockResolvedValue([SearchResult.create({ chunk, score: 0.03, similarity: 0.41 })]);

    const res = await request(app).post("/knowledge/search").send({ text: "  disk full  " });

    expect(searchKnowledge.execute).toHaveBeenCalledWith("disk full");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      results: [
        { documentId: "postmortems/disk.md", position: 2, score: 0.03, similarity: 0.41, content: "The disk filled up." },
      ],
    });
  });

  it("returns an empty list when nothing was found", async () => {
    searchKnowledge.execute.mockResolvedValue([]);

    const res = await request(app).post("/knowledge/search").send({ text: "Eiffel Tower" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ results: [] });
  });

  it("returns 400 when text is missing", async () => {
    const res = await request(app).post("/knowledge/search").send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid request");
    expect(searchKnowledge.execute).not.toHaveBeenCalled();
  });

  it("returns 400 when text is only spaces", async () => {
    const res = await request(app).post("/knowledge/search").send({ text: "   " });

    expect(res.status).toBe(400);
    expect(searchKnowledge.execute).not.toHaveBeenCalled();
  });

  it("returns 502 when the embedding model fails", async () => {
    searchKnowledge.execute.mockRejectedValue(new EmbeddingModelError("Insufficient credits"));

    const res = await request(app).post("/knowledge/search").send({ text: "disk full" });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: "Insufficient credits" });
  });
});
