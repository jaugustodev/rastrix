import type { DatabaseConfig } from "../infra/contracts/postgres/database-config.ts";
import type { QueueUrls } from "../infra/contracts/sqs/queue-urls.ts";

export interface Config {
  database: DatabaseConfig;
  queues: QueueUrls;
  emailFrom: string;
  maxAttempts: number;
}

const databaseUrl = process.env.DATABASE_URL ?? "";
const emailQueueUrl = process.env.EMAIL_QUEUE_URL ?? "";
const smsQueueUrl = process.env.SMS_QUEUE_URL ?? "";
const emailFrom = process.env.SES_FROM_ADDRESS ?? "";
const maxAttempts = Number(process.env.MAX_ATTEMPTS);

if (databaseUrl === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.worker.example to .env.worker.");
}

if (emailQueueUrl === "" || smsQueueUrl === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.worker.example to .env.worker.");
}

if (emailFrom === "") {
  throw new Error("SES_FROM_ADDRESS is not set. Copy .env.worker.example to .env.worker.");
}

if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
  throw new Error("MAX_ATTEMPTS must be a positive integer. Copy .env.worker.example to .env.worker.");
}

export const config: Config = {
  database: { url: databaseUrl },
  queues: { email: emailQueueUrl, sms: smsQueueUrl },
  emailFrom,
  maxAttempts,
};
