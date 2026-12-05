import type { Counter, Histogram, Meter } from "@opentelemetry/api";
import type { Metrics } from "../../shared/observability/metrics.ts";
import type { NotificationRepository } from "../../domain/notification/notification.repository.ts";

export class OtelMetrics implements Metrics {
  readonly notificationsProcessed: Counter;
  readonly notificationProviderDuration: Histogram;

  constructor(meter: Meter, repository: NotificationRepository) {
    this.notificationsProcessed = meter.createCounter("notifications.processed", {
      unit: "{notification}",
    });
    this.notificationProviderDuration = meter.createHistogram("notification.provider.duration", {
      unit: "ms",
    });

    // Additive count (can go up and down), so UpDownCounter rather than Gauge.
    // The name is kept so the existing Grafana queries (notifications_stored) still match.
    meter
      .createObservableUpDownCounter("notifications.stored", { unit: "{notification}" })
      .addCallback(async (result) => {
        result.observe(await repository.count());
      });
  }
}
