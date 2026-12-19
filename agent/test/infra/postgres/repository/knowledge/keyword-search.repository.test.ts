import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Chunk } from "../../../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeRepositoryError } from "../../../../../src/domain/knowledge/knowledge.errors.ts";
import { PostgresKeywordSearchRepository } from "../../../../../src/infra/postgres/repository/knowledge/keyword-search.repository.ts";

const documentId = "postmortems/2026-08-22-postgres-disk-full.md";

describe("PostgresKeywordSearchRepository", () => {
  const query = vi.fn();
  const fakePool = { query } as unknown as Pool;
  let repository: PostgresKeywordSearchRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    repository = new PostgresKeywordSearchRepository(fakePool);
  });

  it("sends the question and the limit to Postgres", async () => {
    query.mockResolvedValue({ rows: [] });

    await repository.searchByWords("connect ECONNREFUSED", 20);

    expect(query).toHaveBeenCalledWith("SELECT * FROM search_chunks_by_words($1, $2)", ["connect ECONNREFUSED", 20]);
  });

  it("returns the chunks in the order Postgres gave", async () => {
    query.mockResolvedValue({
      rows: [
        { document_id: documentId, position: 2, content: "connect ECONNREFUSED" },
        { document_id: documentId, position: 0, content: "connection refused" },
      ],
    });

    const found = await repository.searchByWords("connect ECONNREFUSED", 20);

    expect(found).toEqual([
      Chunk.create({ documentId, position: 2, content: "connect ECONNREFUSED" }),
      Chunk.create({ documentId, position: 0, content: "connection refused" }),
    ]);
  });

  it("turns a database error into KnowledgeRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5433");
    query.mockRejectedValue(failure);

    await expect(repository.searchByWords("disk full", 20)).rejects.toThrow(
      new KnowledgeRepositoryError("The knowledge base search by words failed", { cause: failure }),
    );
  });
});
