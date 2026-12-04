import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../domain/notification/notification.provider.ts";
import type { FaultOptions } from "../../shared/config.ts";

// Decorator: wraps any provider and makes it slow or failing on purpose, to simulate incidents.
export class FaultInjectionProvider implements NotificationProvider {
  readonly channel: Channel;

  constructor(
    private readonly inner: NotificationProvider,
    private readonly options: FaultOptions,
  ) {
    this.channel = inner.channel;
  }

  async send(notification: Notification): Promise<void> {
    if (this.options.extraLatencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.extraLatencyMs));
    }

    if (Math.random() < this.options.failureRate) {
      throw new Error(`Injected failure: ${this.channel} provider unavailable`);
    }

    await this.inner.send(notification);
  }
}
