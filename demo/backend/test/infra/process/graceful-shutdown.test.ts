import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { shutdownTelemetry } = vi.hoisted(() => ({ shutdownTelemetry: vi.fn() }));

vi.mock("../../../src/infra/observability/otel.ts", () => ({ shutdownTelemetry }));

import { onShutdown } from "../../../src/infra/process/graceful-shutdown.ts";

type SignalHandler = (signal: NodeJS.Signals) => Promise<void>;

describe("onShutdown", () => {
  const logger = { info: vi.fn(), error: vi.fn() };
  let handlers: Map<string, SignalHandler>;
  let exit: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetAllMocks();
    shutdownTelemetry.mockResolvedValue(undefined);
    handlers = new Map();
    vi.spyOn(process, "once").mockImplementation(((event: string, handler: SignalHandler) => {
      handlers.set(event, handler);
      return process;
    }) as typeof process.once);
    exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as typeof process.exit);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("listens for SIGTERM and SIGINT", () => {
    onShutdown(vi.fn(), logger);

    expect([...handlers.keys()]).toEqual(["SIGTERM", "SIGINT"]);
  });

  it("stops the app, then flushes telemetry, then exits with 0", async () => {
    const order: string[] = [];
    const stop = vi.fn(async () => {
      order.push("stop");
    });
    shutdownTelemetry.mockImplementation(async () => {
      order.push("telemetry");
    });
    exit.mockImplementation((() => {
      order.push("exit");
    }) as typeof process.exit);
    onShutdown(stop, logger);

    await handlers.get("SIGTERM")?.("SIGTERM");

    expect(order).toEqual(["stop", "telemetry", "exit"]);
    expect(exit).toHaveBeenCalledWith(0);
    expect(logger.info).toHaveBeenCalledWith({ signal: "SIGTERM" }, "Shutting down");
    expect(logger.info).toHaveBeenCalledWith("Shutdown complete");
  });

  it("logs a failed stop, still flushes telemetry and exits with 1", async () => {
    const error = new Error("pool already ended");
    onShutdown(vi.fn().mockRejectedValue(error), logger);

    await handlers.get("SIGTERM")?.("SIGTERM");

    expect(logger.error).toHaveBeenCalledWith({ err: error }, "Shutdown failed");
    expect(shutdownTelemetry).toHaveBeenCalled();
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("logs a failed telemetry flush and still exits", async () => {
    const error = new Error("collector unreachable");
    shutdownTelemetry.mockRejectedValue(error);
    onShutdown(vi.fn().mockResolvedValue(undefined), logger);

    await handlers.get("SIGTERM")?.("SIGTERM");

    expect(logger.error).toHaveBeenCalledWith({ err: error }, "Telemetry shutdown failed");
    expect(exit).toHaveBeenCalledWith(0);
  });

  it("stops only once when a second signal arrives during the shutdown", async () => {
    const stop = vi.fn().mockResolvedValue(undefined);
    onShutdown(stop, logger);

    await Promise.all([handlers.get("SIGTERM")?.("SIGTERM"), handlers.get("SIGINT")?.("SIGINT")]);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledTimes(1);
  });
});
