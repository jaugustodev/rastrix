import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from "@opentelemetry/semantic-conventions";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { NodeSDK, start, shutdown, PeriodicExportingMetricReader } = vi.hoisted(() => ({
  NodeSDK: vi.fn(),
  start: vi.fn(),
  shutdown: vi.fn(),
  PeriodicExportingMetricReader: vi.fn(),
}));

vi.mock("@opentelemetry/sdk-node", () => ({ NodeSDK }));
vi.mock("@opentelemetry/sdk-metrics", () => ({ PeriodicExportingMetricReader }));

type SdkConfig = { resource: { attributes: Record<string, unknown> }; instrumentations: unknown[] };

function sdkConfig(): SdkConfig {
  return NodeSDK.mock.calls[0]?.[0] as SdkConfig;
}

describe("otel", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    NodeSDK.mockImplementation(function () {
      return { start, shutdown };
    });
    PeriodicExportingMetricReader.mockImplementation(function () {
      return {};
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts the SDK as soon as it is imported", async () => {
    await import("../../../src/infra/observability/otel.ts");

    expect(start).toHaveBeenCalledTimes(1);
  });

  it("names the service from OTEL_SERVICE_NAME", async () => {
    vi.stubEnv("OTEL_SERVICE_NAME", "rastrix-demo-worker");

    await import("../../../src/infra/observability/otel.ts");

    expect(sdkConfig().resource.attributes).toMatchObject({
      [ATTR_SERVICE_NAME]: "rastrix-demo-worker",
      [ATTR_SERVICE_VERSION]: "0.1.0",
    });
  });

  it("falls back to rastrix-demo when OTEL_SERVICE_NAME is not set", async () => {
    vi.stubEnv("OTEL_SERVICE_NAME", undefined);

    await import("../../../src/infra/observability/otel.ts");

    expect(sdkConfig().resource.attributes[ATTR_SERVICE_NAME]).toBe("rastrix-demo");
  });

  it("exports metrics at the interval in OTEL_METRIC_EXPORT_INTERVAL", async () => {
    vi.stubEnv("OTEL_METRIC_EXPORT_INTERVAL", "1000");

    await import("../../../src/infra/observability/otel.ts");

    expect(PeriodicExportingMetricReader).toHaveBeenCalledWith(expect.objectContaining({ exportIntervalMillis: 1000 }));
  });

  it("exports metrics every 5 seconds when OTEL_METRIC_EXPORT_INTERVAL is not set", async () => {
    vi.stubEnv("OTEL_METRIC_EXPORT_INTERVAL", undefined);

    await import("../../../src/infra/observability/otel.ts");

    expect(PeriodicExportingMetricReader).toHaveBeenCalledWith(expect.objectContaining({ exportIntervalMillis: 5000 }));
  });

  it("turns on the automatic instrumentations", async () => {
    await import("../../../src/infra/observability/otel.ts");

    expect(sdkConfig().instrumentations.length).toBeGreaterThan(0);
  });

  it("shuts the SDK down, so the last spans, metrics and logs are sent", async () => {
    shutdown.mockResolvedValue(undefined);
    const { shutdownTelemetry } = await import("../../../src/infra/observability/otel.ts");

    await shutdownTelemetry();

    expect(shutdown).toHaveBeenCalledTimes(1);
  });
});
