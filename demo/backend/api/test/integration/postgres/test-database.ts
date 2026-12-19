import { readFile } from "node:fs/promises";
import { Pool } from "pg";

const SERVER_URL = "postgresql://rastrix:rastrix@localhost:5432";

export async function createTestDatabase(name: string): Promise<string> {
  const database = `notifications_test_${name}`;
  const server = new Pool({ connectionString: `${SERVER_URL}/postgres` });

  try {
    await server.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await server.query(`CREATE DATABASE ${database}`);
  } finally {
    await server.end();
  }

  const url = `${SERVER_URL}/${database}`;
  const pool = new Pool({ connectionString: url });

  try {
    await pool.query(await readFile(new URL("../../../db/init.sql", import.meta.url), "utf8"));
  } finally {
    await pool.end();
  }

  return url;
}
