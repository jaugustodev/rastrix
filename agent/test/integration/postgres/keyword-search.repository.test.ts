import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { PostgresKeywordSearchRepository } from "../../../src/infra/postgres/repository/knowledge/keyword-search.repository.ts";
import { PostgresKnowledgeWriteRepository } from "../../../src/infra/postgres/repository/knowledge/knowledge-write.repository.ts";
import { createTestDatabase, embedding } from "./test-database.ts";

const document = KnowledgeDocument.create({
  id: "postmortems/incidents.md",
  type: "postmortems",
  title: "Incidents",
  content: "Text.",
});

const diskFilled = Chunk.create({
  documentId: document.id,
  content: "The Postgres disk filled up and writes failed.",
  position: 0,
});
const smsTimeout = Chunk.create({
  documentId: document.id,
  content: "The SMS provider timed out after the deploy.",
  position: 1,
});
const diskFull = Chunk.create({
  documentId: document.id,
  content: "Postgres refused connections while the disk was full.",
  position: 2,
});

describe("PostgresKeywordSearchRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresKeywordSearchRepository;

  beforeAll(async () => {
    pool = await createTestDatabase("keyword_search");
    await new PostgresKnowledgeWriteRepository(pool).replaceAll(
      [document],
      [diskFilled, smsTimeout, diskFull],
      [embedding(1), embedding(0, 1), embedding(0, 0, 1)],
    );
    repository = new PostgresKeywordSearchRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("finds the chunks with any word of the question, the one with more words first", async () => {
    const found = await repository.searchByWords("disk full", 20);

    expect(found).toEqual([diskFull, diskFilled]);
  });

  it("finds other forms of the same word", async () => {
    const found = await repository.searchByWords("disks", 20);

    expect(found).toEqual(expect.arrayContaining([diskFilled, diskFull]));
    expect(found).toHaveLength(2);
  });

  it("accepts punctuation and quotes in the question", async () => {
    const found = await repository.searchByWords("what's the 'SMS' provider?!", 20);

    expect(found).toEqual([smsTimeout]);
  });

  it("returns nothing when the question has only common words", async () => {
    const found = await repository.searchByWords("the and of", 20);

    expect(found).toEqual([]);
  });

  it("returns nothing when no chunk has the words", async () => {
    const found = await repository.searchByWords("kafka", 20);

    expect(found).toEqual([]);
  });

  it("returns at most the limit", async () => {
    const found = await repository.searchByWords("disk full", 1);

    expect(found).toEqual([diskFull]);
  });
});
