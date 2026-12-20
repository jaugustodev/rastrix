import type { DatabaseConfig } from "../infra/contracts/postgres/database-config.ts";

export interface Config {
  port: number;
  database: DatabaseConfig;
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
};
