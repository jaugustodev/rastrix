import { describe, expect, it, vi } from "vitest";

const { register } = vi.hoisted(() => ({ register: vi.fn() }));

vi.mock("import-in-the-middle/register-hooks.mjs", () => ({ register }));

describe("register-hooks", () => {
  it("registers the import hooks as soon as it is imported, so OpenTelemetry can patch the libraries", async () => {
    await import("../../../src/infra/observability/register-hooks.ts");

    expect(register).toHaveBeenCalledTimes(1);
  });
});
