import type { Config } from "./contracts/config.ts";

const port = Number(process.env.PORT ?? 3000);
const databaseUrl = process.env.DATABASE_URL ?? "";
const emailQueueUrl = process.env.EMAIL_QUEUE_URL ?? "";
const smsQueueUrl = process.env.SMS_QUEUE_URL ?? "";

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: "${process.env.PORT}"`);
}

if (databaseUrl === "") {
  throw new Error("DATABASE_URL is not set. Copy .env.api.example to .env.api.");
}

if (emailQueueUrl === "" || smsQueueUrl === "") {
  throw new Error("EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.api.example to .env.api.");
}

export const config: Config = {
  port,
  database: { url: databaseUrl },
  queues: { email: emailQueueUrl, sms: smsQueueUrl },
};
