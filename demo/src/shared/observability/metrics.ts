import type { Counter, Histogram } from "@opentelemetry/api";

export interface Metrics {
  readonly notificationsProcessed: Counter;
  readonly notificationProviderDuration: Histogram;
}
