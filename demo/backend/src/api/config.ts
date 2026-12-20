import type { DatabaseConfig } from "../infra/contracts/postgres/database-config.ts";
import type { QueueUrls } from "../infra/contracts/sqs/queue-urls.ts";

export interface Config {
  port: number;
  database: DatabaseConfig;
  queues: QueueUrls;
}

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: "${process.env.PORT}"`);
}

export const config: Config = {
  port,
  database: {
    url: process.env.DATABASE_URL ?? "",
  },
  queues: {
    email: process.env.EMAIL_QUEUE_URL ?? "",
    sms: process.env.SMS_QUEUE_URL ?? "",
  },
};
