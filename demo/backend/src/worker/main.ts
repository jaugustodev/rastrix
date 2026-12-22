import { logger } from "../infra/observability/logger.ts";
import { createContainer } from "./container.ts";
import { config } from "./config.ts";

const { consumers } = createContainer(config);

logger.info("Worker is reading the notification queues");

await Promise.all(consumers.map((consumer) => consumer.start()));
