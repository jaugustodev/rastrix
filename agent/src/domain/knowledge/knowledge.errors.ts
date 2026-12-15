export class InvalidKnowledgeDocumentError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidKnowledgeDocumentError"
    }
}

export class InvalidChunkError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidChunkError"
    }
}

export class EmbeddingModelError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmbeddingModelError";
  }
}

export class KnowledgeRepositoryError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "KnowledgeRepositoryError";
    }
}