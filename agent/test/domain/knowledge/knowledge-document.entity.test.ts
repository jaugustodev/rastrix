import { describe, expect, it } from "vitest";
import type { CreateKnowledgeDocumentInput } from "../../../src/domain/contracts/knowledge/knowledge-document.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { InvalidKnowledgeDocumentError } from "../../../src/domain/knowledge/knowledge.errors.ts";

const validInput: CreateKnowledgeDocumentInput = {
  id: "playbooks/postgres-disk-full.md",
  type: "playbooks",
  title: "Postgres disk full",
  content: "# Postgres disk full\n\nCheck the disk usage first.\n",
};

describe("KnowledgeDocument", () => {
  describe("create", () => {
    it("creates a document with its id, type, title and content", () => {
      const document = KnowledgeDocument.create(validInput);

      expect(document).toBeInstanceOf(KnowledgeDocument);
      expect(document.id).toBe(validInput.id);
      expect(document.type).toBe(validInput.type);
      expect(document.title).toBe(validInput.title);
      expect(document.content).toBe(validInput.content);
    });

    it("accepts a document from the root folder", () => {
      const document = KnowledgeDocument.create({ ...validInput, id: "glossary.md", type: "general" });

      expect(document.id).toBe("glossary.md");
      expect(document.type).toBe("general");
    });

    it("keeps the content exactly as given, with its spaces and line breaks", () => {
      const content = "\n# Restart\n\n    sudo systemctl restart postgres\n\n";

      const document = KnowledgeDocument.create({ ...validInput, content });

      expect(document.content).toBe(content);
    });
  });

  describe("id", () => {
    it.each([
      { description: "empty", id: "" },
      { description: "only spaces", id: "   " },
      { description: "only tabs and line breaks", id: "\t\n" },
    ])("rejects an id that is $description", ({ id }) => {
      expect(() => KnowledgeDocument.create({ ...validInput, id })).toThrow(
        new InvalidKnowledgeDocumentError("Document id is required"),
      );
    });

    it("accepts any file format, because choosing the files is the loader's job", () => {
      const document = KnowledgeDocument.create({ ...validInput, id: "playbooks/postgres-disk-full.pdf" });

      expect(document.id).toBe("playbooks/postgres-disk-full.pdf");
    });
  });

  describe("type", () => {
    it.each([
      { description: "empty", type: "" },
      { description: "only spaces", type: "   " },
      { description: "only tabs and line breaks", type: "\t\n" },
    ])("rejects a type that is $description", ({ type }) => {
      expect(() => KnowledgeDocument.create({ ...validInput, type })).toThrow(
        new InvalidKnowledgeDocumentError("Document playbooks/postgres-disk-full.md has no type"),
      );
    });
  });

  describe("title", () => {
    it.each([
      { description: "empty", title: "" },
      { description: "only spaces", title: "   " },
      { description: "only tabs and line breaks", title: "\t\n" },
    ])("rejects a title that is $description", ({ title }) => {
      expect(() => KnowledgeDocument.create({ ...validInput, title })).toThrow(
        new InvalidKnowledgeDocumentError("Document playbooks/postgres-disk-full.md has no title"),
      );
    });
  });

  describe("content", () => {
    it.each([
      { description: "empty", content: "" },
      { description: "only spaces", content: "   " },
      { description: "only tabs and line breaks", content: " \n\t\n " },
    ])("rejects content that is $description", ({ content }) => {
      expect(() => KnowledgeDocument.create({ ...validInput, content })).toThrow(
        new InvalidKnowledgeDocumentError("Document playbooks/postgres-disk-full.md is empty"),
      );
    });
  });
});
