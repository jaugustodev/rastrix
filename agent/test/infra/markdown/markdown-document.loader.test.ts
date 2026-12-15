import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { KnowledgeDocument } from "../../../src/domain/knowledge/knowledge-document.entity.ts";
import { InvalidKnowledgeDocumentError } from "../../../src/domain/knowledge/knowledge.errors.ts";
import { MarkdownDocumentLoader } from "../../../src/infra/markdown/markdown-document.loader.ts";

describe("MarkdownDocumentLoader", () => {
  let rootDir: string;

  async function addFile(relativePath: string, content: string): Promise<void> {
    const file = path.join(rootDir, relativePath);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content, "utf8");
  }

  function load(): Promise<KnowledgeDocument[]> {
    return new MarkdownDocumentLoader(rootDir).load();
  }

  beforeEach(async () => {
    rootDir = await mkdtemp(path.join(tmpdir(), "rastrix-knowledge-"));
  });

  afterEach(async () => {
    await rm(rootDir, { recursive: true, force: true });
  });

  describe("finding files", () => {
    it("returns an empty list when the folder is empty", async () => {
      expect(await load()).toEqual([]);
    });

    it("loads Markdown files from the root folder and from folders at any depth", async () => {
      await addFile("glossary.md", "# Glossary\n\nText.");
      await addFile("playbooks/restart.md", "# Restart\n\nText.");
      await addFile("playbooks/databases/postgres/disk-full.md", "# Postgres disk full\n\nText.");

      const documents = await load();

      expect(documents.map((document) => document.id)).toEqual([
        "glossary.md",
        "playbooks/databases/postgres/disk-full.md",
        "playbooks/restart.md",
      ]);
      for (const document of documents) {
        expect(document).toBeInstanceOf(KnowledgeDocument);
      }
    });

    it("ignores files that are not Markdown", async () => {
      await addFile("playbooks/postgres-disk-full.md", "# Postgres disk full\n\nText.");
      await addFile("playbooks/diagram.png", "not markdown");
      await addFile("playbooks/notes.txt", "not markdown");
      await addFile("playbooks/old.md.bak", "not markdown");
      await addFile("playbooks/readme.markdown", "not markdown");

      const documents = await load();

      expect(documents.map((document) => document.id)).toEqual(["playbooks/postgres-disk-full.md"]);
    });

    it("ignores a folder whose name ends with .md", async () => {
      await mkdir(path.join(rootDir, "templates.md"));
      await addFile("playbooks/restart.md", "# Restart\n\nText.");

      const documents = await load();

      expect(documents.map((document) => document.id)).toEqual(["playbooks/restart.md"]);
    });

    it("sorts the documents by id, whatever order the files were created in", async () => {
      await addFile("postmortems/2026-11-sms-errors.md", "# SMS errors after deploy\n\nText.");
      await addFile("playbooks/postgres-disk-full.md", "# Postgres disk full\n\nText.");
      await addFile("findings/latency.md", "# Latency\n\nText.");

      const documents = await load();

      expect(documents.map((document) => document.id)).toEqual([
        "findings/latency.md",
        "playbooks/postgres-disk-full.md",
        "postmortems/2026-11-sms-errors.md",
      ]);
    });

    it("sorts by the id with / on every operating system", async () => {
      await addFile("releases/v10/notes.md", "# Release 10\n\nText.");
      await addFile("releases/v1/notes.md", "# Release 1\n\nText.");

      const documents = await load();

      expect(documents.map((document) => document.id)).toEqual([
        "releases/v1/notes.md",
        "releases/v10/notes.md",
      ]);
    });
  });

  describe("id and type", () => {
    it("uses the path from the root folder as the id, with / on every operating system", async () => {
      await addFile(path.join("playbooks", "databases", "postgres-disk-full.md"), "# Postgres disk full\n\nText.");

      const [document] = await load();

      expect(document?.id).toBe("playbooks/databases/postgres-disk-full.md");
    });

    it("uses the first folder as the type, however deep the file is", async () => {
      await addFile("playbooks/databases/postgres/disk-full.md", "# Postgres disk full\n\nText.");

      const [document] = await load();

      expect(document?.type).toBe("playbooks");
    });

    it("uses the general type for a file in the root folder", async () => {
      await addFile("glossary.md", "# Glossary\n\nText.");

      const [document] = await load();

      expect(document?.type).toBe("general");
    });
  });

  describe("title", () => {
    it("uses the first level-1 heading, even after other text and level-2 headings", async () => {
      await addFile("findings/latency.md", "Intro line\n\n## Not this one\n\n# Latency findings\n\n# Not this one either");

      const [document] = await load();

      expect(document?.title).toBe("Latency findings");
    });

    it("removes the spaces around the heading text", async () => {
      await addFile("findings/latency.md", "#    Latency findings   \n\nText.");

      const [document] = await load();

      expect(document?.title).toBe("Latency findings");
    });

    it.each([
      { description: "no headings", content: "Only text, no headings." },
      { description: "only level-2 headings", content: "## Steps\n\nText." },
      { description: "a # without a space after it", content: "#Latency\n\nText." },
      { description: "an empty level-1 heading", content: "#   \n\nText." },
    ])("uses the file name as the title when the file has $description", async ({ content }) => {
      await addFile("findings/latency-notes.md", content);

      const [document] = await load();

      expect(document?.title).toBe("latency-notes");
    });

    it("removes only the .md extension from the file name", async () => {
      await addFile("findings/v1.2-release.md", "Only text, no headings.");

      const [document] = await load();

      expect(document?.title).toBe("v1.2-release");
    });
  });

  describe("content", () => {
    it("keeps the content of the file as it is", async () => {
      const content = "# Restart\n\nRun this:\n\n    sudo systemctl restart postgres\n\n";
      await addFile("playbooks/restart.md", content);

      const [document] = await load();

      expect(document?.content).toBe(content);
    });

    it("turns Windows line endings into \\n before reading the title", async () => {
      await addFile("playbooks/restart.md", "# Restart\r\n\r\nStep one.\r\n");

      const [document] = await load();

      expect(document?.content).toBe("# Restart\n\nStep one.\n");
      expect(document?.title).toBe("Restart");
    });
  });

  describe("errors", () => {
    it("fails when the root folder does not exist", async () => {
      const loader = new MarkdownDocumentLoader(path.join(rootDir, "missing"));

      await expect(loader.load()).rejects.toMatchObject({ code: "ENOENT" });
    });

    it.each([
      { description: "empty", content: "" },
      { description: "only spaces and line breaks", content: "  \n\t\n" },
    ])("fails with the document id when a file is $description", async ({ content }) => {
      await addFile("findings/2026/empty.md", content);

      await expect(load()).rejects.toThrow(
        new InvalidKnowledgeDocumentError("Document findings/2026/empty.md is empty"),
      );
    });

    it("fails the whole load when one file is invalid, even if the others are valid", async () => {
      await addFile("playbooks/restart.md", "# Restart\n\nText.");
      await addFile("playbooks/zz-empty.md", "   ");

      await expect(load()).rejects.toThrow(InvalidKnowledgeDocumentError);
    });
  });
});
