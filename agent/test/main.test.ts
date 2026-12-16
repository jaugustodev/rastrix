import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createContainer, listen, info } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  listen: vi.fn(),
  info: vi.fn(),
}));

vi.mock("../src/container.ts", () => ({ createContainer }));
vi.mock("../src/infra/observability/logger.ts", () => ({ logger: { info } }));

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ app: { listen } });
    listen.mockImplementation((_port: number, onListening: () => void) => onListening());
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("PORT", "3110");
    vi.stubEnv("CHAT_MODELS", "model-a:free,model-b:free");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts the server on the configured port and logs where it runs", async () => {
    await import("../src/main.ts");

    expect(createContainer).toHaveBeenCalledWith(expect.objectContaining({ port: 3110 }));
    expect(listen).toHaveBeenCalledWith(3110, expect.any(Function));
    expect(info).toHaveBeenCalledWith("Agent running at http://localhost:3110");
    expect(info).toHaveBeenCalledWith("Models: model-a:free, model-b:free");
    expect(info).toHaveBeenCalledWith('Provider sort: "throughput"');
  });

  it.each([
    { description: "empty", apiKey: "" },
    { description: "not set", apiKey: undefined },
  ])("does not start when OPENROUTER_API_KEY is $description", async ({ apiKey }) => {
    vi.stubEnv("OPENROUTER_API_KEY", apiKey);

    await expect(import("../src/main.ts")).rejects.toThrow(
      "OPENROUTER_API_KEY is not set. Copy .env.example to .env and add your key.",
    );
    expect(createContainer).not.toHaveBeenCalled();
  });
});
