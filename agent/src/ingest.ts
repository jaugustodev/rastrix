import type { IngestDocumentsResult } from "./application/knowledge/interfaces/ingest-documents.ts";
import { createContainer } from "./container.ts";
import { logger } from "./infra/observability/logger.ts";
import { config } from "./shared/config.ts";

const { ingestDocuments, pool } = createContainer(config);

try {
  const result: IngestDocumentsResult = await ingestDocuments.execute();
  logger.info(`Ingested ${result.documents} documents and ${result.chunks} chunks`);
} finally {
  await pool.end();
}