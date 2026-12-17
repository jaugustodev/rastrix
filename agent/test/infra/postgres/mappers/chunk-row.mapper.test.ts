import { describe, expect, it } from "vitest";
import { Chunk } from "../../../../src/domain/knowledge/chunk.entity.ts";
import { InvalidChunkError } from "../../../../src/domain/knowledge/knowledge.errors.ts";
import { toChunk } from "../../../../src/infra/postgres/mappers/chunk-row.mapper.ts";

describe("toChunk", () => {
  it("turns a row with database column names into a Chunk", () => {
    const chunk = toChunk({ document_id: "postmortems/disk.md", position: 3, content: "The disk filled up." });

    expect(chunk).toEqual(
      Chunk.create({ documentId: "postmortems/disk.md", position: 3, content: "The disk filled up." }),
    );
  });

  it("rejects a row that is not a valid chunk", () => {
    expect(() => toChunk({ document_id: "postmortems/disk.md", position: 0, content: "  " })).toThrow(
      new InvalidChunkError("Chunk 0 of postmortems/disk.md is empty"),
    );
  });
});
