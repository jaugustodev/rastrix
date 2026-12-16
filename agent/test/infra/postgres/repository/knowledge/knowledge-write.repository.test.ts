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
  const release = vi.fn();
  const connect = vi.fn();
  const fakePool = { connect } as unknown as Pool;
  let repository: PostgresKnowledgeWriteRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    connect.mockResolvedValue({ query, release });
    repository = new PostgresKnowledgeWriteRepository(fakePool);
  });

  it("replaces the whole base inside one transaction", async () => {
    await repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]]);

    expect(query).toHaveBeenNthCalledWith(1, "BEGIN");
    expect(query).toHaveBeenNthCalledWith(2, "DELETE FROM documents");
    expect(query).toHaveBeenNthCalledWith(
      3,
      "INSERT INTO documents (id, type, title) VALUES ($1, $2, $3)",
      ["postmortems/2026-08-22-postgres-disk-full.md", "postmortems", "Postgres disk full"],
    );
    expect(query).toHaveBeenNthCalledWith(
      4,
      "INSERT INTO chunks (document_id, position, content, embedding) VALUES ($1, $2, $3, $4)",
      [
        "postmortems/2026-08-22-postgres-disk-full.md",
        0,
        "# Postgres disk full\n\nThe disk filled up.",
        "[0.1,-0.2,0.3]",
      ],
    );
    expect(query).toHaveBeenNthCalledWith(5, "COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("rolls back and gives the connection back when a query fails", async () => {
    const failure = new Error("connection lost");
    query.mockImplementation(async (sql: string) => {
      if (sql.startsWith("INSERT INTO chunks")) {
        throw failure;
      }
    });

    await expect(repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]])).rejects.toThrow(
      new KnowledgeRepositoryError("Saving the knowledge base failed", { cause: failure }),
    );

    expect(query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(query).not.toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("turns a connection failure into KnowledgeRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5433");
    connect.mockRejectedValue(failure);

    await expect(repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]])).rejects.toThrow(
      new KnowledgeRepositoryError("Saving the knowledge base failed", { cause: failure }),
    );
  });

  it("rejects chunks and embeddings of different sizes before touching the database", async () => {
    await expect(repository.replaceAll([document], [chunk], [])).rejects.toThrow(
      new KnowledgeRepositoryError("Got 1 chunks but 0 embeddings: each chunk needs exactly one"),
    );

    expect(connect).not.toHaveBeenCalled();
  });
});
