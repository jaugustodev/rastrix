import { readFile } from "node:fs/promises";
import { Pool } from "pg";

const SERVER_URL = "postgresql://rastrix:rastrix@localhost:5433";

export async function createTestDatabase(name: string): Promise<Pool> {
  const database = `knowledge_test_${name}`;
  const server = new Pool({ connectionString: `${SERVER_URL}/postgres` });

  try {
    await server.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await server.query(`CREATE DATABASE ${database}`);
  } finally {
    await server.end();
  }

  const pool = new Pool({ connectionString: `${SERVER_URL}/${database}` });
  await pool.query(await readFile(new URL("../../../db/init.sql", import.meta.url), "utf8"));
  return pool;
}

export function embedding(...values: number[]): number[] {
  return Array.from({ length: 1536 }, (_, index) => values[index] ?? 0);
}
