import { createContainer } from "./container.ts";
import { logger } from "../infra/observability/logger.ts";
import { config } from "./config.ts";

if (config.database.url === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.api.example to .env.api.");
}

if (config.queues.email === "" || config.queues.sms === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.api.example to .env.api.");
}

const { app } = createContainer(config);

app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});
