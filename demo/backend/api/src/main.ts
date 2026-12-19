import { createContainer } from "./container.ts";
import { logger } from "@rastrix-demo/infra";
import { config } from "./shared/config.ts";

if (config.database.url === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
}

if (config.queues.email === "" || config.queues.sms === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.example to .env.");
}

const { app } = createContainer(config);

app.listen(config.port, () => {
  logger.info(`Server running at http://localhost:${config.port}`);
});
