import { afterAll, describe, expect, it, vi } from "vitest";

const { built } = vi.hoisted(() => ({ built: [] as { type: string; args: unknown[] }[] }));

function recorder(type: string) {
  return class {
    readonly type = type;
    readonly args: unknown[];
    constructor(...args: unknown[]) {
      this.args = args;
      built.push({ type, args });
    }
  };
}

vi.mock("../../src/application/notification/send-outcome/sent.strategy.ts", () => ({ SentStrategy: recorder("sent") }));
vi.mock("../../src/application/notification/send-outcome/give-up.strategy.ts", () => ({ GiveUpStrategy: recorder("give-up") }));
vi.mock("../../src/application/notification/send-outcome/retry.strategy.ts", () => ({ RetryStrategy: recorder("retry") }));
vi.mock("../../src/application/notification/process-notification.use-case.ts", () => ({
  ProcessNotificationUseCase: recorder("process"),
}));

const { createContainer } = await import("../../src/worker/container.ts");
const { SqsNotificationConsumer } = await import("../../src/infra/sqs/sqs-notification.consumer.ts");
const { SesEmailProvider } = await import("../../src/infra/providers/ses-email.provider.ts");
const { SmsProvider } = await import("../../src/infra/providers/sms.provider.ts");

type Recorded = { type: string; args: unknown[] };

describe("worker createContainer", () => {
  const { consumers, pool } = createContainer({
    database: { url: "postgresql://rastrix:rastrix@localhost:5432/notifications" },
    queues: { email: "https://sqs.example/email", sms: "https://sqs.example/sms" },
    emailFrom: "sender@example.com",
    maxAttempts: 5,
  });
  const process = built.find((entry) => entry.type === "process") as Recorded;
  const [, registry, strategies] = process.args as [unknown, { get(channel: string): unknown }, Record<string, Recorded>];

  afterAll(async () => {
    await pool.end();
  });

  it("creates one consumer per channel", () => {
    expect(consumers).toHaveLength(2);
    expect(consumers.every((consumer) => consumer instanceof SqsNotificationConsumer)).toBe(true);
  });

  it("sends email through SES and sms through the fake provider", () => {
    expect(registry.get("email")).toBeInstanceOf(SesEmailProvider);
    expect(registry.get("sms")).toBeInstanceOf(SmsProvider);
  });

  it("gives every send outcome a strategy", () => {
    expect(Object.keys(strategies).sort()).toEqual(
      ["account_problem", "invalid_request", "rejected_by_provider", "sent", "throttled", "unknown"].sort(),
    );
  });

  it("marks a sent result as sent", () => {
    expect(strategies.sent?.type).toBe("sent");
  });

  it("gives up at once on a rejected or invalid request, with that reason", () => {
    expect(strategies.rejected_by_provider?.type).toBe("give-up");
    expect(strategies.rejected_by_provider?.args[2]).toBe("rejected_by_provider");
    expect(strategies.invalid_request?.type).toBe("give-up");
    expect(strategies.invalid_request?.args[2]).toBe("invalid_request");
  });

  it.each([
    ["throttled", 60],
    ["account_problem", 30],
    ["unknown", 30],
  ])("retries %s after %i seconds, up to the configured attempts, then gives up as retries_exhausted", (outcome, delay) => {
    const retry = strategies[outcome] as Recorded;
    const [, whenExhausted, delaySeconds, maxAttempts] = retry.args as [unknown, Recorded, number, number];

    expect(retry.type).toBe("retry");
    expect(delaySeconds).toBe(delay);
    expect(maxAttempts).toBe(5);
    expect(whenExhausted.type).toBe("give-up");
    expect(whenExhausted.args[2]).toBe("retries_exhausted");
  });
});
