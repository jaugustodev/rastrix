import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { DocumentLoader } from "../../domain/knowledge/document-loader.ts";
import { KnowledgeDocument } from "../../domain/knowledge/knowledge-document.entity.ts";

const DEFAULT_TYPE = "general";

export class MarkdownDocumentLoader implements DocumentLoader {
  constructor(private readonly rootDir: string) {}

  async load(): Promise<KnowledgeDocument[]> {
    const entries = await readdir(this.rootDir, { recursive: true, withFileTypes: true });
    const ids = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => this.#toId(path.join(entry.parentPath, entry.name)))
      .sort();

    const documents: KnowledgeDocument[] = [];
    for (const id of ids) {
      const content = (await readFile(path.join(this.rootDir, id), "utf8")).replaceAll("\r\n", "\n");
      documents.push(this.#toDocument(id, content));
    }
    return documents;
  }

  #toId(file: string): string {
    return path.relative(this.rootDir, file).split(path.sep).join("/");
  }

  #toDocument(id: string, content: string): KnowledgeDocument {
    const folders = id.split("/");
    const type = folders.length > 1 ? (folders[0] ?? DEFAULT_TYPE) : DEFAULT_TYPE;

    return KnowledgeDocument.create({ id, type, title: this.#title(id, content), content });
  }

  #title(id: string, content: string): string {
    const heading = content.split("\n").find((line) => line.startsWith("# "));
    const title = heading?.slice(2).trim() ?? "";
    return title !== "" ? title : path.basename(id, ".md");
  }
}