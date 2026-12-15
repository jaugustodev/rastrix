import type { Chunk } from "./chunk.entity.ts";
import type { KnowledgeDocument } from "./knowledge-document.entity.ts";

export interface DocumentChunker {
    split(document: KnowledgeDocument) : Promise<Chunk[]>;
}