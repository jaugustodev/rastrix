import type { DatabaseConfig } from "../infra/contracts/postgres/database-config.ts";
import type { QueueUrls } from "../infra/contracts/sqs/queue-urls.ts";

export interface Config {
  database: DatabaseConfig;
  queues: QueueUrls;
}

const databaseUrl = process.env.DATABASE_URL ?? "";

if (databaseUrl === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.worker.example to .env.worker.");
}

const emailQueueUrl = process.env.EMAIL_QUEUE_URL ?? "";
const smsQueueUrl = process.env.SMS_QUEUE_URL ?? "";

if (emailQueueUrl === "" || smsQueueUrl === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.worker.example to .env.worker.");
}

export const config: Config = {
  database: { url: databaseUrl },
  queues: { email: emailQueueUrl, sms: smsQueueUrl },
};
