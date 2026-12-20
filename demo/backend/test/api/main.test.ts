import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createContainer, listen, info } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  listen: vi.fn(),
  info: vi.fn(),
}));

vi.mock("../../src/api/container.ts", () => ({ createContainer }));
vi.mock("../../src/infra/observability/logger.ts", () => ({ logger: { info } }));

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ app: { listen } });
    listen.mockImplementation((_port: number, onListening: () => void) => onListening());
    vi.stubEnv("PORT", "3010");
    vi.stubEnv("DATABASE_URL", "postgresql://rastrix:rastrix@localhost:5432/notifications");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts the server on the configured port with the database from DATABASE_URL", async () => {
    await import("../../src/api/main.ts");

    expect(createContainer).toHaveBeenCalledWith({
      port: 3010,
      database: { url: "postgresql://rastrix:rastrix@localhost:5432/notifications" },
    });
    expect(listen).toHaveBeenCalledWith(3010, expect.any(Function));
    expect(info).toHaveBeenCalledWith("Server running at http://localhost:3010");
  });

  it.each([
    { description: "empty", url: "" },
    { description: "not set", url: undefined },
  ])("does not start when DATABASE_URL is $description", async ({ url }) => {
    vi.stubEnv("DATABASE_URL", url);

    await expect(import("../../src/api/main.ts")).rejects.toThrow("DATABASE_URL is not set. Copy .env.api.example to .env.api.");
    expect(createContainer).not.toHaveBeenCalled();
  });
});
