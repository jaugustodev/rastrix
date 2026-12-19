import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Chunk } from "../../../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeRepositoryError } from "../../../../../src/domain/knowledge/knowledge.errors.ts";
import { PostgresSemanticSearchRepository } from "../../../../../src/infra/postgres/repository/knowledge/semantic-search.repository.ts";

const documentId = "postmortems/2026-08-22-postgres-disk-full.md";

describe("PostgresSemanticSearchRepository", () => {
  const query = vi.fn();
  const fakePool = { query } as unknown as Pool;
  let repository: PostgresSemanticSearchRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    repository = new PostgresSemanticSearchRepository(fakePool);
  });

  it("sends the vector, the limit and the minimum similarity to Postgres", async () => {
    query.mockResolvedValue({ rows: [] });

    await repository.searchByMeaning([0.1, -0.2, 0.3], 20, 0.15);

    expect(query).toHaveBeenCalledWith("SELECT * FROM search_chunks_by_meaning($1, $2, $3)", ["[0.1,-0.2,0.3]", 20, 0.15]);
  });

  it("returns the chunks with their similarity, in the order Postgres gave", async () => {
    query.mockResolvedValue({
      rows: [
        { document_id: documentId, position: 3, content: "Drop the abandoned slot.", similarity: 0.53 },
        { document_id: documentId, position: 0, content: "The disk filled up.", similarity: 0.41 },
      ],
    });

    const found = await repository.searchByMeaning([0.1, -0.2, 0.3], 20, 0.15);

    expect(found).toEqual([
      {
        chunk: Chunk.create({ documentId, position: 3, content: "Drop the abandoned slot." }),
        similarity: 0.53,
      },
      {
        chunk: Chunk.create({ documentId, position: 0, content: "The disk filled up." }),
        similarity: 0.41,
      },
    ]);
  });

  it("turns a database error into KnowledgeRepositoryError, keeping the cause", async () => {
    const failure = new Error("connect ECONNREFUSED 127.0.0.1:5433");
    query.mockRejectedValue(failure);

    await expect(repository.searchByMeaning([0.1, -0.2, 0.3], 20, 0.15)).rejects.toThrow(
      new KnowledgeRepositoryError("The knowledge base search by meaning failed", { cause: failure }),
    );
  });
});
