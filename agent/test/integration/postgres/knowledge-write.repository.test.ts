import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { KnowledgeRepositoryError } from "../../../src/domain/knowledge/knowledge.errors.ts";
import { PostgresKnowledgeWriteRepository } from "../../../src/infra/postgres/repository/knowledge/knowledge-write.repository.ts";
import { createTestDatabase, embedding } from "./test-database.ts";

function documentWith(id: string): KnowledgeDocument {
  return KnowledgeDocument.create({ id, type: "postmortems", title: `Title of ${id}`, content: "Text." });
}

const disk = documentWith("postmortems/disk.md");
const sms = documentWith("postmortems/sms.md");

const diskChunks = [
  Chunk.create({ documentId: disk.id, content: "The disk filled up.", position: 0 }),
  Chunk.create({ documentId: disk.id, content: "Drop the abandoned slot.", position: 1 }),
];
const smsChunk = Chunk.create({ documentId: sms.id, content: "The SMS provider timed out.", position: 0 });

describe("PostgresKnowledgeWriteRepository (real Postgres)", () => {
  let pool: Pool;
  let repository: PostgresKnowledgeWriteRepository;

  beforeAll(async () => {
    pool = await createTestDatabase("write");
    repository = new PostgresKnowledgeWriteRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  async function savedDocuments() {
    const result = await pool.query("SELECT id, type, title FROM documents ORDER BY id");
    return result.rows;
  }

  async function savedChunks() {
    const result = await pool.query(
      "SELECT document_id, position, content, embedding::text AS embedding FROM chunks ORDER BY document_id, position",
    );
    return result.rows;
  }

  it("saves the documents, their chunks and the embedding of each chunk", async () => {
    await repository.replaceAll([disk], diskChunks, [embedding(0.5), embedding(0, 0.25)]);

    expect(await savedDocuments()).toEqual([
      { id: "postmortems/disk.md", type: "postmortems", title: "Title of postmortems/disk.md" },
    ]);
    expect(await savedChunks()).toEqual([
      {
        document_id: "postmortems/disk.md",
        position: 0,
        content: "The disk filled up.",
        embedding: JSON.stringify(embedding(0.5)),
      },
      {
        document_id: "postmortems/disk.md",
        position: 1,
        content: "Drop the abandoned slot.",
        embedding: JSON.stringify(embedding(0, 0.25)),
      },
    ]);
  });

  it("replaces the whole base, removing documents and chunks that are not in the new one", async () => {
    await repository.replaceAll([disk], diskChunks, [embedding(1), embedding(0, 1)]);

    await repository.replaceAll([sms], [smsChunk], [embedding(0, 0, 1)]);

    expect((await savedDocuments()).map(({ id }) => id)).toEqual(["postmortems/sms.md"]);
    expect((await savedChunks()).map(({ content }) => content)).toEqual(["The SMS provider timed out."]);
  });

  it("keeps the old base when saving the new one fails", async () => {
    await repository.replaceAll([disk], diskChunks, [embedding(1), embedding(0, 1)]);
    const orphan = Chunk.create({ documentId: "postmortems/missing.md", content: "No document.", position: 0 });

    await expect(repository.replaceAll([sms], [orphan], [embedding(1)])).rejects.toThrow(KnowledgeRepositoryError);

    expect((await savedDocuments()).map(({ id }) => id)).toEqual(["postmortems/disk.md"]);
    expect(await savedChunks()).toHaveLength(2);
  });

  it("rejects an embedding with a size the table does not accept", async () => {
    await expect(repository.replaceAll([disk], [diskChunks[0]!], [[0.1, 0.2, 0.3]])).rejects.toMatchObject({
      name: "KnowledgeRepositoryError",
      cause: { message: "expected 1536 dimensions, not 3" },
    });
  });
});
