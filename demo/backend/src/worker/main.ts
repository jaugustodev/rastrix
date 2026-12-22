import { logger } from "../infra/observability/logger.ts";
import { onShutdown } from "../infra/process/graceful-shutdown.ts";
import { createContainer } from "./container.ts";
import { config } from "./config.ts";

const { consumers, pool } = createContainer(config);

logger.info("Worker is reading the notification queues");

const running = Promise.all(consumers.map((consumer) => consumer.start()));

onShutdown(async () => {
  for (const consumer of consumers) {
    consumer.stop();
  }
  await running;
  await pool.end();
}, logger);

await running;
