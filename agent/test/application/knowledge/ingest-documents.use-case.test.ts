import { beforeEach, describe, expect, it, vi } from "vitest";
import { IngestDocumentsUseCase } from "../../../src/application/knowledge/ingest-documents.use-case.ts";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { EmbeddingModelError, KnowledgeRepositoryError } from "../../../src/domain/knowledge/knowledge.errors.ts";

const document = KnowledgeDocument.create({
  id: "postmortems/2026-08-22-postgres-disk-full.md",
  type: "postmortems",
  title: "Postgres disk full",
  content: "# Postgres disk full\n\nThe disk filled up.\n\n## Fix\n\nDrop the old replication slot.",
});

const chunks = [
  Chunk.create({ documentId: document.id, content: "# Postgres disk full\n\nThe disk filled up.", position: 0 }),
  Chunk.create({ documentId: document.id, content: "## Fix\n\nDrop the old replication slot.", position: 1 }),
];

describe("IngestDocumentsUseCase", () => {
  const loader = { load: vi.fn() };
  const chunker = { split: vi.fn() };
  const embeddingModel = { embed: vi.fn() };
  const repository = { replaceAll: vi.fn() };
  let useCase: IngestDocumentsUseCase;

  beforeEach(() => {
    vi.resetAllMocks();
    loader.load.mockResolvedValue([document]);
    chunker.split.mockResolvedValue(chunks);
    embeddingModel.embed.mockResolvedValue([[0.1, 0.2], [0.3, 0.4]]);
    useCase = new IngestDocumentsUseCase(loader, chunker, embeddingModel, repository);
  });

  it("reads, cuts, embeds and saves the documents", async () => {
    const result = await useCase.execute();

    expect(chunker.split).toHaveBeenCalledWith(document);
    expect(embeddingModel.embed).toHaveBeenCalledWith([
      "# Postgres disk full\n\nThe disk filled up.",
      "## Fix\n\nDrop the old replication slot.",
    ]);
    expect(repository.replaceAll).toHaveBeenCalledWith([document], chunks, [[0.1, 0.2], [0.3, 0.4]]);
    expect(result).toEqual({ documents: 1, chunks: 2 });
  });

  it("keeps the old base when the embedding model fails", async () => {
    embeddingModel.embed.mockRejectedValue(new EmbeddingModelError("OpenRouter is down"));

    await expect(useCase.execute()).rejects.toThrow(new EmbeddingModelError("OpenRouter is down"));

    expect(repository.replaceAll).not.toHaveBeenCalled();
  });

  it("fails when saving the base fails", async () => {
    repository.replaceAll.mockRejectedValue(new KnowledgeRepositoryError("Saving the knowledge base failed"));

    await expect(useCase.execute()).rejects.toThrow(
      new KnowledgeRepositoryError("Saving the knowledge base failed"),
    );
  });
});