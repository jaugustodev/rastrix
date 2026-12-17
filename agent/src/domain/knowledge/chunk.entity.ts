import type { CreateChunkInput } from "../contracts/knowledge/chunk.ts";
import { InvalidChunkError } from "./knowledge.errors.ts";

export class Chunk {
  readonly documentId: string;
  readonly content: string;
  readonly position: number;

  private constructor(input: CreateChunkInput) {
    this.documentId = input.documentId;
    this.content = input.content;
    this.position = input.position;
  }

  static create(input: CreateChunkInput): Chunk {
    if (input.documentId.trim() === "") {
      throw new InvalidChunkError("Chunk document id is required");
    }

    if (input.content.trim() === "") {
      throw new InvalidChunkError(`Chunk ${input.position} of ${input.documentId} is empty`);
    }

    if (!Number.isInteger(input.position) || input.position < 0) {
      throw new InvalidChunkError(`Invalid chunk position: ${input.position}`);
    }

    return new Chunk(input);
  }

  get id(): string {
    return `${this.documentId}#${this.position}`;
  }
}
