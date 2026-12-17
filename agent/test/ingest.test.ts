import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmbeddingModelError } from "../src/domain/knowledge/knowledge.errors.ts";

const { createContainer, execute, end, info } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  execute: vi.fn(),
  end: vi.fn(),
  info: vi.fn(),
}));

vi.mock("../src/container.ts", () => ({ createContainer }));
vi.mock("../src/infra/observability/logger.ts", () => ({ logger: { info } }));

describe("ingest", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ ingestDocuments: { execute }, pool: { end } });
  });

  it("ingests the documents, logs the totals and closes the database pool", async () => {
    execute.mockResolvedValue({ documents: 5, chunks: 42 });

    await import("../src/ingest.ts");

    expect(info).toHaveBeenCalledWith("Ingested 5 documents and 42 chunks");
    expect(end).toHaveBeenCalledOnce();
  });

  it("closes the database pool even when the ingestion fails", async () => {
    execute.mockRejectedValue(new EmbeddingModelError("OpenRouter is down"));

    await expect(import("../src/ingest.ts")).rejects.toThrow(new EmbeddingModelError("OpenRouter is down"));

    expect(info).not.toHaveBeenCalled();
    expect(end).toHaveBeenCalledOnce();
  });
});
