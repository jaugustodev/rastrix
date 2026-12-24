import type { Counter, Histogram } from "@opentelemetry/api";

export type ProcessedAs = "sent" | "retry" | "gave_up" | "error";

export interface Metrics {
  readonly notificationsProcessed: Counter;
  readonly notificationProviderDuration: Histogram;
}
