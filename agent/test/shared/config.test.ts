import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

async function loadConfig() {
  const { config } = await import("../../src/shared/config.ts");
  return config;
}

describe("config", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("port", () => {
    it("uses 3002 when PORT is not set", async () => {
      vi.stubEnv("PORT", undefined);

      expect((await loadConfig()).port).toBe(3002);
    });

    it("reads the port from PORT", async () => {
      vi.stubEnv("PORT", "3110");

      expect((await loadConfig()).port).toBe(3110);
    });

    it.each(["abc", "0", "-1", "3.5"])('stops the app when PORT is "%s"', async (port) => {
      vi.stubEnv("PORT", port);

      await expect(loadConfig()).rejects.toThrow(`Invalid PORT: "${port}"`);
    });
  });

  describe("chat models", () => {
    it("uses openrouter/free when CHAT_MODELS is not set", async () => {
      vi.stubEnv("CHAT_MODELS", undefined);

      expect((await loadConfig()).openRouter.models).toEqual(["openrouter/free"]);
    });

    it("splits CHAT_MODELS by comma, trimming spaces and skipping empty names", async () => {
      vi.stubEnv("CHAT_MODELS", " model-a:free , ,model-b:free,");

      expect((await loadConfig()).openRouter.models).toEqual(["model-a:free", "model-b:free"]);
    });
  });
});
