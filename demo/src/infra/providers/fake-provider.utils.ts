
export function simulateLatency(maxLatencyMs: number): Promise<void> {
  const delayMs = Math.random() * maxLatencyMs;
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}
