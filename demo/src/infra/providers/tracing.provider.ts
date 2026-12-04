import { SpanStatusCode, type Tracer } from "@opentelemetry/api";
import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../domain/notification/notification.provider.ts";

// Decorator: wraps any provider and records its send() as a span ("email.send", "sms.send", ...).
export class TracingProvider implements NotificationProvider {
  readonly channel: Channel;

  constructor(
    private readonly inner: NotificationProvider,
    private readonly tracer: Tracer,
  ) {
    this.channel = inner.channel;
  }

  send(notification: Notification): Promise<void> {
    const attributes = {
      "notification.channel": notification.channel,
      "notification.id": notification.id,
    };

    return this.tracer.startActiveSpan(`${this.channel}.send`, { attributes }, async (span) => {
      try {
        await this.inner.send(notification);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        span.recordException(error instanceof Error ? error : message);
        span.setStatus({ code: SpanStatusCode.ERROR, message });
        throw error;
      } finally {
        span.end();
      }
    });
  }
}
