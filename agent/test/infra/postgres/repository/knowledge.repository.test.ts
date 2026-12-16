import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Chunk } from "../../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../../src/domain/knowledge/knowledge-document.entity.ts";
import { KnowledgeRepositoryError } from "../../../../src/domain/knowledge/knowledge.errors.ts";
import { PostgresKnowledgeRepository } from "../../../../src/infra/postgres/repository/knowledge.repository.ts";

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

describe("PostgresKnowledgeRepository", () => {
  const query = vi.fn();
  const release = vi.fn();
  const connect = vi.fn();
  const poolQuery = vi.fn();
  const fakePool = { connect, query: poolQuery } as unknown as Pool;
  let repository: PostgresKnowledgeRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    connect.mockResolvedValue({ query, release });
    repository = new PostgresKnowledgeRepository(fakePool);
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

    await expect(repository.replaceAll([document], [chunk], [[0.1, -0.2, 0.3]])).rejects.toBe(failure);

    expect(query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(query).not.toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalledOnce();
  });

  it("rejects chunks and embeddings of different sizes before touching the database", async () => {
    await expect(repository.replaceAll([document], [chunk], [])).rejects.toThrow(
      new KnowledgeRepositoryError("Got 1 chunks but 0 embeddings: each chunk needs exactly one"),
    );

    expect(connect).not.toHaveBeenCalled();
  });

  describe("searchByMeaning", () => {
    it("sends the vector, the limit and the minimum similarity to Postgres", async () => {
      poolQuery.mockResolvedValue({ rows: [] });

      await repository.searchByMeaning([0.1, -0.2, 0.3], 20, 0.15);

      expect(poolQuery).toHaveBeenCalledWith(expect.any(String), ["[0.1,-0.2,0.3]", 20, 0.15]);
    });

    it("returns the chunks with their similarity, in the order Postgres gave", async () => {
      poolQuery.mockResolvedValue({
        rows: [
          { document_id: document.id, position: 3, content: "Drop the abandoned slot.", similarity: 0.53 },
          { document_id: document.id, position: 0, content: "The disk filled up.", similarity: 0.41 },
        ],
      });

      const found = await repository.searchByMeaning([0.1, -0.2, 0.3], 20, 0.15);

      expect(found).toEqual([
        {
          chunk: Chunk.create({ documentId: document.id, position: 3, content: "Drop the abandoned slot." }),
          similarity: 0.53,
        },
        {
          chunk: Chunk.create({ documentId: document.id, position: 0, content: "The disk filled up." }),
          similarity: 0.41,
        },
      ]);
    });
  });

  describe("searchByWords", () => {
    it("sends the question and the limit to Postgres", async () => {
      poolQuery.mockResolvedValue({ rows: [] });

      await repository.searchByWords("connect ECONNREFUSED", 20);

      expect(poolQuery).toHaveBeenCalledWith(expect.any(String), ["connect ECONNREFUSED", 20]);
    });

    it("returns the chunks in the order Postgres gave", async () => {
      poolQuery.mockResolvedValue({
        rows: [
          { document_id: document.id, position: 2, content: "connect ECONNREFUSED" },
          { document_id: document.id, position: 0, content: "connection refused" },
        ],
      });

      const found = await repository.searchByWords("connect ECONNREFUSED", 20);

      expect(found).toEqual([
        Chunk.create({ documentId: document.id, position: 2, content: "connect ECONNREFUSED" }),
        Chunk.create({ documentId: document.id, position: 0, content: "connection refused" }),
      ]);
    });
  });
});
