export class InvalidKnowledgeDocumentError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidKnowledgeDocumentError"
    }
}