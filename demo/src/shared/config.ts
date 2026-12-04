export interface FaultOptions {
  /** Chance (0 to 1) that a send fails. */
  failureRate: number;
  /** Delay added before every send, in milliseconds. */
  extraLatencyMs: number;
}

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: "${process.env.PORT}"`);
}

export const config = { port };
