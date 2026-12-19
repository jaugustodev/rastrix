import type { KnowledgeDocument } from "../../../domain/knowledge/knowledge-document.entity.ts";
import type { DocumentRow } from "../../contracts/postgres/document-row.ts";

export function toDocumentRow(document: KnowledgeDocument): DocumentRow {
  return {
    id: document.id,
    type: document.type,
    title: document.title,
  };
}
