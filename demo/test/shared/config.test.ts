import { describe, it, expect } from "vitest";
import { loadFaultConfig } from "../../src/shared/config.ts";

const noFaults = { failureRate: 0, extraLatencyMs: 0 };

describe("loadFaultConfig", () => {
  it("defaults every channel to no faults", () => {
    expect(loadFaultConfig({})).toEqual({ email: noFaults, sms: noFaults, push: noFaults });
  });

  it("reads failure rate and extra latency per channel", () => {
    const faults = loadFaultConfig({
      FAULT_SMS_FAILURE_RATE: "0.8",
      FAULT_EMAIL_EXTRA_LATENCY_MS: "3000",
    });

    expect(faults).toEqual({
      email: { failureRate: 0, extraLatencyMs: 3000 },
      sms: { failureRate: 0.8, extraLatencyMs: 0 },
      push: noFaults,
    });
  });

  it("treats an empty string as unset", () => {
    expect(loadFaultConfig({ FAULT_SMS_FAILURE_RATE: "" }).sms).toEqual(noFaults);
  });

  it.each(["1.5", "-0.1"])("rejects a failure rate outside 0..1 (%s)", (value) => {
    expect(() => loadFaultConfig({ FAULT_SMS_FAILURE_RATE: value })).toThrow(/FAULT_SMS_FAILURE_RATE/);
  });

  it("rejects a non-numeric value", () => {
    expect(() => loadFaultConfig({ FAULT_PUSH_EXTRA_LATENCY_MS: "abc" })).toThrow(
      /FAULT_PUSH_EXTRA_LATENCY_MS/,
    );
  });

  it("rejects a negative latency", () => {
    expect(() => loadFaultConfig({ FAULT_EMAIL_EXTRA_LATENCY_MS: "-1" })).toThrow(
      /FAULT_EMAIL_EXTRA_LATENCY_MS/,
    );
  });
});
