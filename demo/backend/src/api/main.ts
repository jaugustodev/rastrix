import { createContainer } from "./container.ts";
import { logger } from "../infra/observability/logger.ts";
import { onShutdown } from "../infra/process/graceful-shutdown.ts";
import { config } from "./config.ts";

const { app, pool } = createContainer(config);

const server = app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});

onShutdown(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  await pool.end();
}, logger);
