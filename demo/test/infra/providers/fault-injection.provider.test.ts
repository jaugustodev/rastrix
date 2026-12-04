import { describe, it, expect, vi, afterEach } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../../src/domain/notification/notification.provider.ts";
import { FaultInjectionProvider } from "../../../src/infra/providers/fault-injection.provider.ts";

function makeInner(): NotificationProvider & { send: ReturnType<typeof vi.fn> } {
  return { channel: "sms", send: vi.fn().mockResolvedValue(undefined) };
}

const notification = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("FaultInjectionProvider", () => {
  it("uses the inner provider channel", () => {
    const provider = new FaultInjectionProvider(makeInner(), { failureRate: 0, extraLatencyMs: 0 });
    expect(provider.channel).toBe("sms");
  });

  it("passes through when no faults are configured", async () => {
    const inner = makeInner();
    const provider = new FaultInjectionProvider(inner, { failureRate: 0, extraLatencyMs: 0 });

    await provider.send(notification);

    expect(inner.send).toHaveBeenCalledWith(notification);
  });

  it("fails when the random draw is below the failure rate", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.79);
    const inner = makeInner();
    const provider = new FaultInjectionProvider(inner, { failureRate: 0.8, extraLatencyMs: 0 });

    await expect(provider.send(notification)).rejects.toThrow("Injected failure: sms provider unavailable");
    expect(inner.send).not.toHaveBeenCalled();
  });

  it("does not fail when the random draw equals the failure rate", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.8);
    const inner = makeInner();
    const provider = new FaultInjectionProvider(inner, { failureRate: 0.8, extraLatencyMs: 0 });

    await provider.send(notification);

    expect(inner.send).toHaveBeenCalledOnce();
  });

  it("never fails with a failure rate of 0", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const inner = makeInner();
    const provider = new FaultInjectionProvider(inner, { failureRate: 0, extraLatencyMs: 0 });

    await provider.send(notification);

    expect(inner.send).toHaveBeenCalledOnce();
  });

  it("waits the extra latency before calling the provider", async () => {
    vi.useFakeTimers();
    const inner = makeInner();
    const provider = new FaultInjectionProvider(inner, { failureRate: 0, extraLatencyMs: 3000 });

    const promise = provider.send(notification);

    await vi.advanceTimersByTimeAsync(2999);
    expect(inner.send).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(inner.send).toHaveBeenCalledOnce();

    await promise;
  });
});
