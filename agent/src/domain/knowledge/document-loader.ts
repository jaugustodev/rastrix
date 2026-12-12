import type { KnowledgeDocument } from "./knowledge-document.entity.ts";

export interface DocumentLoader {
    load(): Promise<KnowledgeDocument[]>;
}