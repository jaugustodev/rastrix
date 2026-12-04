import { describe, it, expect, vi, beforeEach } from "vitest";
import { SpanStatusCode, type Tracer } from "@opentelemetry/api";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { NotificationProvider } from "../../../src/domain/notification/notification.provider.ts";
import { TracingProvider } from "../../../src/infra/providers/tracing.provider.ts";

function makeSpan() {
  return { recordException: vi.fn(), setStatus: vi.fn(), end: vi.fn() };
}

function makeTracer(span: ReturnType<typeof makeSpan>) {
  return {
    startActiveSpan: vi.fn((_name: string, _options: unknown, fn: (s: unknown) => unknown) => fn(span)),
  };
}

function makeInner(): NotificationProvider & { send: ReturnType<typeof vi.fn> } {
  return { channel: "sms", send: vi.fn().mockResolvedValue(undefined) };
}

describe("TracingProvider", () => {
  let span: ReturnType<typeof makeSpan>;
  let tracer: ReturnType<typeof makeTracer>;
  let inner: ReturnType<typeof makeInner>;
  let provider: TracingProvider;
  let notification: Notification;

  beforeEach(() => {
    span = makeSpan();
    tracer = makeTracer(span);
    inner = makeInner();
    provider = new TracingProvider(inner, tracer as unknown as Tracer);
    notification = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });
  });

  it("uses the inner provider channel", () => {
    expect(provider.channel).toBe("sms");
  });

  it('starts a "<channel>.send" span with channel and id attributes', async () => {
    await provider.send(notification);

    expect(tracer.startActiveSpan).toHaveBeenCalledWith(
      "sms.send",
      { attributes: { "notification.channel": "sms", "notification.id": notification.id } },
      expect.any(Function),
    );
    expect(inner.send).toHaveBeenCalledWith(notification);
    expect(span.setStatus).not.toHaveBeenCalled();
    expect(span.end).toHaveBeenCalledOnce();
  });

  it("marks the span as error and rethrows when the provider fails", async () => {
    const error = new Error("boom");
    inner.send.mockRejectedValue(error);

    await expect(provider.send(notification)).rejects.toBe(error);

    expect(span.recordException).toHaveBeenCalledWith(error);
    expect(span.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR, message: "boom" });
    expect(span.end).toHaveBeenCalledOnce();
  });

  it("rethrows non-Error values unchanged", async () => {
    inner.send.mockRejectedValue("oops");

    await expect(provider.send(notification)).rejects.toBe("oops");

    expect(span.recordException).toHaveBeenCalledWith("oops");
    expect(span.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR, message: "oops" });
    expect(span.end).toHaveBeenCalledOnce();
  });
});
