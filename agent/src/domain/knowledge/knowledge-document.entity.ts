import { InvalidKnowledgeDocumentError } from "./knowledge.errors.ts";

export interface CreateKnowledgeDocumentInput {
  id: string;
  type: string;
  title: string;
  content: string;
}

export class KnowledgeDocument {
  readonly id: string;
  readonly type: string;
  readonly title: string;
  readonly content: string;

  private constructor(input: CreateKnowledgeDocumentInput) {
    this.id = input.id;
    this.type = input.type;
    this.title = input.title;
    this.content = input.content;
  }

  static create(input: CreateKnowledgeDocumentInput): KnowledgeDocument {
    if (!input.id.endsWith(".md")) {
      throw new InvalidKnowledgeDocumentError(`Only Markdown documents are supported: "${input.id}"`);
    }

    if (input.type.trim() === "") {
      throw new InvalidKnowledgeDocumentError(`Document ${input.id} has no type`);
    }

    if (input.title.trim() === "") {
      throw new InvalidKnowledgeDocumentError(`Document ${input.id} has no title`);
    }

    if (input.content.trim() === "") {
      throw new InvalidKnowledgeDocumentError(`Document ${input.id} is empty`);
    }

    return new KnowledgeDocument(input);
  }
}
