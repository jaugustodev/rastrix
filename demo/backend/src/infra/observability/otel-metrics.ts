import type { Counter, Histogram, Meter } from "@opentelemetry/api";
import type { Metrics } from "../../shared/metrics.ts";
import type { NotificationRepository } from "../../application/contracts/notification/notification-repository.ts";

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

    meter
      .createObservableUpDownCounter("notifications.stored", { unit: "{notification}" })
      .addCallback(async (result) => {
        result.observe(await repository.count());
      });
  }
}
