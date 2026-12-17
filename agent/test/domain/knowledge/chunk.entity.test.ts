import { describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import type { CreateChunkInput } from "../../../src/domain/contracts/knowledge/chunk.ts";
import { InvalidChunkError } from "../../../src/domain/knowledge/knowledge.errors.ts";

const validInput: CreateChunkInput = {
  documentId: "playbooks/postgres-disk-full.md",
  content: "## Fix\n\nRemove old log files first.",
  position: 2,
};

describe("Chunk", () => {
  describe("create", () => {
    it("creates a chunk with its document, content and position", () => {
      const chunk = Chunk.create(validInput);

      expect(chunk).toBeInstanceOf(Chunk);
      expect(chunk.documentId).toBe(validInput.documentId);
      expect(chunk.content).toBe(validInput.content);
      expect(chunk.position).toBe(validInput.position);
    });

    it("rejects a chunk without document id", () => {
      expect(() => Chunk.create({ ...validInput, documentId: " " })).toThrow(
        new InvalidChunkError("Chunk document id is required"),
      );
    });

    it("rejects an empty chunk", () => {
      expect(() => Chunk.create({ ...validInput, content: " \n " })).toThrow(
        new InvalidChunkError("Chunk 2 of playbooks/postgres-disk-full.md is empty"),
      );
    });

    it("rejects a negative or decimal position", () => {
      expect(() => Chunk.create({ ...validInput, position: -1 })).toThrow(
        new InvalidChunkError("Invalid chunk position: -1"),
      );
      expect(() => Chunk.create({ ...validInput, position: 1.5 })).toThrow(
        new InvalidChunkError("Invalid chunk position: 1.5"),
      );
    });
  });

  describe("id", () => {
    it("joins the document and the position, so it is different for every chunk", () => {
      expect(Chunk.create(validInput).id).toBe("playbooks/postgres-disk-full.md#2");
    });
  });
});
