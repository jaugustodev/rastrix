import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { DocumentChunker } from "../../application/contracts/knowledge/document-chunker.ts";
import { Chunk } from "../../domain/knowledge/chunk.entity.ts";
import type { KnowledgeDocument } from "../../domain/knowledge/knowledge-document.entity.ts";
import type { ChunkingConfig } from "../contracts/markdown/chunking-config.ts";

export class MarkdownChunker implements DocumentChunker {
  readonly #splitter: RecursiveCharacterTextSplitter;

  constructor(config: ChunkingConfig) {
    this.#splitter = RecursiveCharacterTextSplitter.fromLanguage("markdown", config);
  }

  async split(document: KnowledgeDocument): Promise<Chunk[]> {
    const pieces = await this.#splitter.splitText(document.content);

    return pieces.map((content, position) =>
      Chunk.create({ documentId: document.id, content, position })
    );
  }
}