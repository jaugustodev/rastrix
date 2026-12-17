import type { KnowledgeDocument } from "../../../domain/knowledge/knowledge-document.entity.ts";

export interface DocumentLoader {
  load(): Promise<KnowledgeDocument[]>;
}
