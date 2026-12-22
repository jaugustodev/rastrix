import { Pool } from "pg";
import type { DatabaseConfig } from "../contracts/postgres/database-config.ts";
import type { Logger } from "../../shared/logger.ts";

export function createPool(config: DatabaseConfig, logger: Logger): Pool {
  const pool = new Pool({ connectionString: config.url });

  pool.on("error", (error) => {
    logger.error({ err: error }, "Idle Postgres connection failed");
  });

  return pool;
}
