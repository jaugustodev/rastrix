import type { IngestDocumentsResult } from "./application/knowledge/knowledge.use-cases.ts";
import { createContainer } from "./container.ts";
import { config } from "./shared/config.ts";

const { ingestDocuments, pool } = createContainer(config);

try {
  const result: IngestDocumentsResult = await ingestDocuments.execute();
  console.info(`Ingested ${result.documents} documents and ${result.chunks} chunks`);
} finally {
  await pool.end();
}