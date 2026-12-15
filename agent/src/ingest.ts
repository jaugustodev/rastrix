import { createContainer } from "./container.ts";
import { config } from "./shared/config.ts";

const { ingestDocuments, pool } = createContainer(config);

try {
  const result = await ingestDocuments.execute();
  console.info(`Ingested ${result.documents} documents and ${result.chunks} chunks`);
} finally {
  await pool.end();
}