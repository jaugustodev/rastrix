import { logger } from "@rastrix-demo/infra";
import { createContainer } from "./container.ts";
import { config } from "./shared/config.ts";

if (config.database.url === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
}

if (config.queues.email === "" || config.queues.sms === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.example to .env.");
}

const { consumers } = createContainer(config);

logger.info("Worker is reading the notification queues");

await Promise.all(consumers.map((consumer) => consumer.start()));
