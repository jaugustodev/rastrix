import { describe, expect, it } from "vitest";
import { KnowledgeDocument } from "../../../../src/domain/knowledge/knowledge-document.entity.ts";
import { toDocumentRow } from "../../../../src/infra/postgres/mappers/document-row.mapper.ts";

describe("toDocumentRow", () => {
  it("keeps only the columns of the documents table, leaving the content out", () => {
    const document = KnowledgeDocument.create({
      id: "postmortems/disk.md",
      type: "postmortems",
      title: "Postgres disk full",
      content: "# Postgres disk full\n\nThe disk filled up.",
    });

    expect(toDocumentRow(document)).toEqual({
      id: "postmortems/disk.md",
      type: "postmortems",
      title: "Postgres disk full",
    });
  });
});
