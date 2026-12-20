import type { DatabaseConfig } from "../infra/contracts/postgres/database-config.ts";
import type { QueueUrls } from "../infra/contracts/sqs/queue-urls.ts";

export interface Config {
  database: DatabaseConfig;
  queues: QueueUrls;
}

export const config: Config = {
  database: {
    url: process.env.DATABASE_URL ?? "",
  },
  queues: {
    email: process.env.EMAIL_QUEUE_URL ?? "",
    sms: process.env.SMS_QUEUE_URL ?? "",
  },
};
