import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Chunk } from "../../../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../../../src/domain/knowledge/knowledge-document.entity.ts";
import { KnowledgeRepositoryError } from "../../../../../src/domain/knowledge/knowledge.errors.ts";
import { PostgresKnowledgeWriteRepository } from "../../../../../src/infra/postgres/repository/knowledge/knowledge-write.repository.ts";

const document = KnowledgeDocument.create({
  id: "postmortems/2026-08-22-postgres-disk-full.md",
  type: "postmortems",
  title: "Postgres disk full",
  content: "# Postgres disk full\n\nThe disk filled up.",
});

const chunk = Chunk.create({
  documentId: document.id,
  content: "# Postgres disk full\n\nThe disk filled up.",
  position: 0,
});

describe("PostgresKnowledgeWriteRepository", () => {
  const query = vi.fn();
  const fakePool = { query } as unknown as Pool;
  let repository: PostgresKnowledgeWriteRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    query.mockResolvedValue({ rows: [] });
    repository = new PostgresKnowledgeWriteRepository(fakePool);
  });

  it("replaces the whole base with one call, sending documents and chunks as JSON", async () => {
    await repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]]);

    expect(query).toHaveBeenCalledOnce();
    expect(query).toHaveBeenCalledWith("CALL replace_knowledge_base($1, $2)", [
      JSON.stringify([
        { id: "postmortems/2026-08-22-postgres-disk-full.md", type: "postmortems", title: "Postgres disk full" },
      ]),
      JSON.stringify([
        {
          document_id: "postmortems/2026-08-22-postgres-disk-full.md",
          position: 0,
          content: "# Postgres disk full\n\nThe disk filled up.",
          embedding: [0.1, -0.2, 0.3],
        },
      ]),
    ]);
  });

  it("turns a database failure into KnowledgeRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5433");
    query.mockRejectedValue(failure);

    await expect(repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]])).rejects.toThrow(
      new KnowledgeRepositoryError("Saving the knowledge base failed", { cause: failure }),
    );
  });

  it("rejects chunks and embeddings of different sizes before touching the database", async () => {
    await expect(repository.replaceAll([document], [chunk], [])).rejects.toThrow(
      new KnowledgeRepositoryError("Got 1 chunks but 0 embeddings: each chunk needs exactly one"),
    );

    expect(query).not.toHaveBeenCalled();
  });
});
