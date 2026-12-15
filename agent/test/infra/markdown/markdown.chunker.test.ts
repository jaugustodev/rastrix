import { describe, expect, it } from "vitest";
import { Chunk } from "../../../src/domain/knowledge/chunk.entity.ts";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { MarkdownChunker } from "../../../src/infra/markdown/markdown.chunker.ts";

function documentWith(content: string): KnowledgeDocument {
  return KnowledgeDocument.create({
    id: "playbooks/postgres-disk-full.md",
    type: "playbooks",
    title: "Postgres disk full",
    content,
  });
}

function numberedWords(count: number): string {
  return Array.from({ length: count }, (_, index) => `word${index + 1}`).join(" ");
}

const LOREM =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

function loremMarkdown(sectionCount: number, paragraphsPerSection: number): string {
  return Array.from({ length: sectionCount }, (_, section) => {
    const paragraphs = Array.from(
      { length: paragraphsPerSection },
      (_, paragraph) => `Paragraph ${paragraph + 1}: ${LOREM}`
    );
    return [`## Section ${section + 1}`, ...paragraphs].join("\n\n");
  }).join("\n\n");
}

describe("MarkdownChunker", () => {
  it("returns a document shorter than chunkSize as a single chunk", async () => {
    const chunker = new MarkdownChunker({ chunkSize: 1000, chunkOverlap: 200 });
    const content = "# Postgres disk full\n\n## Check\n\nLook at the disk.\n\n## Fix\n\nFree space.";

    const chunks = await chunker.split(documentWith(content));

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBeInstanceOf(Chunk);
    expect(chunks[0]?.documentId).toBe("playbooks/postgres-disk-full.md");
    expect(chunks[0]?.content).toBe(content);
    expect(chunks[0]?.position).toBe(0);
  });

  it("cuts a long text without headings by size, numbering the chunks in order", async () => {
    const chunker = new MarkdownChunker({ chunkSize: 100, chunkOverlap: 20 });

    const chunks = await chunker.split(documentWith(numberedWords(60)));

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(100);
    }
    expect(chunks.map((chunk) => chunk.position)).toEqual(chunks.map((_, index) => index));
  });

  it("prefers to cut at a heading", async () => {
    const chunker = new MarkdownChunker({ chunkSize: 60, chunkOverlap: 0 });
    const check = "## Check\n\nLook at the disk usage of the data folder.";
    const fix = "## Fix\n\nRemove old log files first.";

    const chunks = await chunker.split(documentWith(`${check}\n\n${fix}`));

    expect(chunks.map((chunk) => chunk.content)).toEqual([check, fix]);
  });

  it("repeats the end of a chunk at the start of the next one", async () => {
    const chunker = new MarkdownChunker({ chunkSize: 100, chunkOverlap: 20 });

    const [first, second] = await chunker.split(documentWith(numberedWords(60)));
    const firstWordOfSecond = second?.content.split(" ")[0] ?? "";

    expect(first?.content.split(" ")).toContain(firstWordOfSecond);
  });

  it("splits a long Markdown document into many chunks of at most chunkSize", async () => {
    const chunker = new MarkdownChunker({ chunkSize: 1000, chunkOverlap: 200 });
    const content = loremMarkdown(20, 10);

    const chunks = await chunker.split(documentWith(content));

    expect(chunks.length).toBeGreaterThan(20);
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(1000);
      expect(content).toContain(chunk.content);
    }
    expect(chunks.map((chunk) => chunk.position)).toEqual(chunks.map((_, index) => index));
  });
});
