import type { DatabaseConfig } from "../../infra/contracts/postgres/database-config.ts";
import type { QueueUrls } from "../../infra/contracts/sqs/queue-urls.ts";

export interface Config {
  port: number;
  database: DatabaseConfig;
  queues: QueueUrls;
}