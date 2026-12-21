import { propagation, ROOT_CONTEXT, SpanKind, SpanStatusCode, trace } from "@opentelemetry/api";

const tracer = trace.getTracer(process.env.OTEL_SERVICE_NAME ?? "rastrix-demo");

export async function traceConsumer(
  spanName: string,
  carrier: Record<string, string | undefined>,
  fn: () => Promise<void>,
  onError: (error: unknown) => void,
): Promise<void> {
  const parentContext = propagation.extract(ROOT_CONTEXT, carrier);

  await tracer.startActiveSpan(spanName, { kind: SpanKind.CONSUMER }, parentContext, async (span) => {
    try {
      await fn();
    } catch (error) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      onError(error);
    } finally {
      span.end();
    }
  });
}
