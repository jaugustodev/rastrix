import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { PostgresKnowledgeWriteRepository } from "../../../src/infra/postgres/repository/knowledge/knowledge-write.repository.ts";
import { PostgresSemanticSearchRepository } from "../../../src/infra/postgres/repository/knowledge/semantic-search.repository.ts";
import { createTestDatabase, embedding } from "./test-database.ts";

const document = KnowledgeDocument.create({
  id: "postmortems/disk.md",
  type: "postmortems",
  title: "Postgres disk full",
  content: "Text.",
});

const same = Chunk.create({ documentId: document.id, content: "Same direction as the question.", position: 0 });
const close = Chunk.create({ documentId: document.id, content: "Half way to the question.", position: 1 });
const unrelated = Chunk.create({ documentId: document.id, content: "Nothing to do with it.", position: 2 });

const question = embedding(1);

describe("PostgresSemanticSearchRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresSemanticSearchRepository;

  beforeAll(async () => {
    pool = await createTestDatabase("semantic_search");
    await new PostgresKnowledgeWriteRepository(pool).replaceAll(
      [document],
      [unrelated, close, same],
      [embedding(0, 0, 1), embedding(1, 1), embedding(1)],
    );
    repository = new PostgresSemanticSearchRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("returns the closest chunks first, with their similarity", async () => {
    const found = await repository.searchByMeaning(question, 20, 0.5);

    expect(found.map(({ chunk }) => chunk)).toEqual([same, close]);
    expect(found[0]?.similarity).toBeCloseTo(1);
    expect(found[1]?.similarity).toBeCloseTo(Math.SQRT1_2);
  });

  it("leaves out chunks below the minimum similarity", async () => {
    const found = await repository.searchByMeaning(question, 20, 0.8);

    expect(found.map(({ chunk }) => chunk)).toEqual([same]);
  });

  it("keeps a chunk with no similarity at all when the minimum is 0", async () => {
    const found = await repository.searchByMeaning(question, 20, 0);

    expect(found.map(({ chunk }) => chunk)).toEqual([same, close, unrelated]);
    expect(found[2]?.similarity).toBeCloseTo(0);
  });

  it("returns at most the limit", async () => {
    const found = await repository.searchByMeaning(question, 1, 0);

    expect(found.map(({ chunk }) => chunk)).toEqual([same]);
  });
});
