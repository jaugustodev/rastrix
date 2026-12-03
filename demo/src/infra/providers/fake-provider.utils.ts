import type { Logger } from "pino";

export type ProviderLogger = Pick<Logger, "info">;

export function simulateLatency(maxLatencyMs: number): Promise<void> {
  const delayMs = Math.random() * maxLatencyMs;
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}
