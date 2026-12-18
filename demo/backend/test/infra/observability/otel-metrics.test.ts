import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Meter, ObservableCallback } from "@opentelemetry/api";
import type { NotificationRepository } from "../../../src/application/contracts/notification/notification-repository.ts";
import { OtelMetrics } from "../../../src/infra/observability/otel-metrics.ts";

describe("OtelMetrics", () => {
  const counter = { add: vi.fn() };
  const histogram = { record: vi.fn() };
  const upDownCounter = { addCallback: vi.fn() };
  const meter = {
    createCounter: vi.fn(),
    createHistogram: vi.fn(),
    createObservableUpDownCounter: vi.fn(),
  };
  const repository = { count: vi.fn() };
  let metrics: OtelMetrics;

  beforeEach(() => {
    meter.createCounter.mockReturnValue(counter);
    meter.createHistogram.mockReturnValue(histogram);
    meter.createObservableUpDownCounter.mockReturnValue(upDownCounter);
    repository.count.mockResolvedValue(42);

    metrics = new OtelMetrics(meter as unknown as Meter, repository as unknown as NotificationRepository);
  });

  it("creates the notifications.processed counter", () => {
    expect(meter.createCounter).toHaveBeenCalledWith("notifications.processed", {
      unit: "{notification}",
    });
    expect(metrics.notificationsProcessed).toBe(counter);
  });

  it("creates the notification.provider.duration histogram in milliseconds", () => {
    expect(meter.createHistogram).toHaveBeenCalledWith("notification.provider.duration", { unit: "ms" });
    expect(metrics.notificationProviderDuration).toBe(histogram);
  });

  it("creates the notifications.stored up-down counter that reads the repository count", async () => {
    expect(meter.createObservableUpDownCounter).toHaveBeenCalledWith("notifications.stored", {
      unit: "{notification}",
    });

    const callback = upDownCounter.addCallback.mock.calls[0]?.[0] as ObservableCallback;
    const result = { observe: vi.fn() };
    await callback(result);

    expect(result.observe).toHaveBeenCalledWith(42);
  });
});
