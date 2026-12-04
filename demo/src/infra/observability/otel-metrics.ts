import type { Counter, Histogram, Meter } from "@opentelemetry/api";
import type { Metrics } from "../../shared/observability/metrics.ts";
import type { NotificationRepository } from "../../domain/notification/notification.repository.ts";

export class OtelMetrics implements Metrics {
  readonly notificationsProcessed: Counter;
  readonly notificationProviderDuration: Histogram;

  constructor(meter: Meter, repository: NotificationRepository) {
    this.notificationsProcessed = meter.createCounter("notifications.processed");
    this.notificationProviderDuration = meter.createHistogram("notification.provider.duration", {
      unit: "ms",
    });

    meter.createObservableGauge("notifications.stored").addCallback(async (result) => {
      result.observe(await repository.count());
    });
  }
}
