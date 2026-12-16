import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Chunk } from "../../../../../src/domain/knowledge/chunk.entity.ts";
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

    expect(query).toHaveBeenCalledWith(expect.any(String), ["connect ECONNREFUSED", 20]);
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
});
