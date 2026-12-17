import type { Chunk } from "../../domain/knowledge/chunk.entity.ts";
import type { KnowledgeDocument } from "../../domain/knowledge/knowledge-document.entity.ts";
import type { DocumentChunker } from "../contracts/knowledge/document-chunker.ts";
import type { DocumentLoader } from "../contracts/knowledge/document-loader.ts";
import type { EmbeddingModel } from "../contracts/knowledge/embedding-model.ts";
import type { IngestDocuments, IngestDocumentsResult } from "../contracts/knowledge/ingest-documents.ts";
import type { KnowledgeWriteRepository } from "../contracts/knowledge/knowledge-write-repository.ts";

export class IngestDocumentsUseCase implements IngestDocuments {
  constructor(
    private readonly loader: DocumentLoader,
    private readonly chunker: DocumentChunker,
    private readonly embeddingModel: EmbeddingModel,
    private readonly repository: KnowledgeWriteRepository,
  ) {}

  async execute(): Promise<IngestDocumentsResult> {
    // 1. Read the documents
    const documents: KnowledgeDocument[] = await this.loader.load();

    // 2. Cut every document into chunks
    const chunks: Chunk[] = [];
    for (const document of documents) {
      chunks.push(...(await this.chunker.split(document)));
    }

    // 3. One vector per chunk, in the same order: embeddings[i] is the vector of chunks[i]
    const embeddings: number[][] = await this.embeddingModel.embed(chunks.map((chunk) => chunk.content));

    // 4. Swap the old base for the new one
    await this.repository.replaceAll(documents, chunks, embeddings);

    return { documents: documents.length, chunks: chunks.length };
  }
}