import type { PoolClient } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPool } from "../../../src/infra/postgres/pool.ts";
import type { Logger } from "../../../src/shared/logger.ts";

describe("createPool", () => {
  const logger = { info: vi.fn(), error: vi.fn() };
  const pool = createPool(
    { url: "postgresql://rastrix:rastrix@localhost:5432/notifications" },
    logger as unknown as Logger,
  );

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("logs a failure of an idle connection instead of crashing the process", () => {
    const failure = new Error("terminating connection due to administrator command");

    pool.emit("error", failure, {} as PoolClient);

    expect(logger.error).toHaveBeenCalledWith({ err: failure }, "Idle Postgres connection failed");
  });
});
