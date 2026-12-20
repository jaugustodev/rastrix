import { logger } from "../infra/observability/logger.ts";
import { createContainer } from "./container.ts";
import { config } from "./config.ts";

if (config.database.url === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.worker.example to .env.worker.");
}

if (config.queues.email === "" || config.queues.sms === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.worker.example to .env.worker.");
}

const { consumers } = createContainer(config);

logger.info("Worker is reading the notification queues");

await Promise.all(consumers.map((consumer) => consumer.start()));
