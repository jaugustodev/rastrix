import { CHANNELS, type Channel } from "../domain/notification/notification.entity.ts";

export interface FaultOptions {
  /** Chance (0 to 1) that a send fails. */
  failureRate: number;
  /** Delay added before every send, in milliseconds. */
  extraLatencyMs: number;
}

export type FaultConfig = Record<Channel, FaultOptions>;

function readNumber(env: NodeJS.ProcessEnv, name: string, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === "") {
    return 0;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`Invalid ${name}: "${raw}" (expected a number from ${min} to ${max})`);
  }
  return value;
}

// Reads FAULT_<CHANNEL>_FAILURE_RATE and FAULT_<CHANNEL>_EXTRA_LATENCY_MS. Unset means no fault.
export function loadFaultConfig(env: NodeJS.ProcessEnv): FaultConfig {
  const entries = CHANNELS.map((channel) => {
    const prefix = `FAULT_${channel.toUpperCase()}`;
    const options: FaultOptions = {
      failureRate: readNumber(env, `${prefix}_FAILURE_RATE`, 0, 1),
      extraLatencyMs: readNumber(env, `${prefix}_EXTRA_LATENCY_MS`, 0, Number.MAX_SAFE_INTEGER),
    };
    return [channel, options] as const;
  });

  return Object.fromEntries(entries) as FaultConfig;
}

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT: "${process.env.PORT}"`);
}

export const config = {
  port,
  faults: loadFaultConfig(process.env),
};
