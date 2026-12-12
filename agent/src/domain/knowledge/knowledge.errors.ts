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