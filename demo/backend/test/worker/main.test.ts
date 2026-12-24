import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createContainer, start, stop, end, info, onShutdown } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
  end: vi.fn(),
  info: vi.fn(),
  onShutdown: vi.fn(),
}));

vi.mock("../../src/worker/container.ts", () => ({ createContainer }));
vi.mock("../../src/infra/observability/logger.ts", () => ({ logger: { info } }));
vi.mock("../../src/infra/process/graceful-shutdown.ts", () => ({ onShutdown }));

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ consumers: [{ start, stop }, { start, stop }], pool: { end } });
    start.mockResolvedValue(undefined);
    end.mockResolvedValue(undefined);
    vi.stubEnv("DATABASE_URL", "postgresql://rastrix:rastrix@localhost:5432/notifications");
    vi.stubEnv("EMAIL_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email");
    vi.stubEnv("SMS_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms");
    vi.stubEnv("SES_FROM_ADDRESS", "you@example.com");
    vi.stubEnv("MAX_ATTEMPTS", "5");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts one consumer per queue with the database and queues from the environment", async () => {
    await import("../../src/worker/main.ts");

    expect(createContainer).toHaveBeenCalledWith({
      database: { url: "postgresql://rastrix:rastrix@localhost:5432/notifications" },
      queues: {
        email: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email",
        sms: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms",
      },
      emailFrom: "you@example.com",
      maxAttempts: 5,
    });
    expect(start).toHaveBeenCalledTimes(2);
    expect(info).toHaveBeenCalledWith("Worker is reading the notification queues");
  });

  it("on shutdown, stops every consumer, waits for them and then closes the database pool", async () => {
    const order: string[] = [];
    stop.mockImplementation(() => order.push("stop"));
    end.mockImplementation(async () => {
      order.push("end");
    });
    await import("../../src/worker/main.ts");

    const [stopWorker] = onShutdown.mock.calls[0] as [() => Promise<void>];
    await stopWorker();

    expect(order).toEqual(["stop", "stop", "end"]);
  });

  it("does not start when DATABASE_URL is not set", async () => {
    vi.stubEnv("DATABASE_URL", undefined);

    await expect(import("../../src/worker/main.ts")).rejects.toThrow("DATABASE_URL is not set. Copy .env.worker.example to .env.worker.");
    expect(createContainer).not.toHaveBeenCalled();
  });

  it.each(["EMAIL_QUEUE_URL", "SMS_QUEUE_URL"])("does not start when %s is not set", async (name) => {
    vi.stubEnv(name, undefined);

    await expect(import("../../src/worker/main.ts")).rejects.toThrow(
      "EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.worker.example to .env.worker.",
    );
    expect(createContainer).not.toHaveBeenCalled();
  });

  it.each([undefined, "zero", "0", "2.5"])("does not start when MAX_ATTEMPTS is %s", async (value) => {
    vi.stubEnv("MAX_ATTEMPTS", value);

    await expect(import("../../src/worker/main.ts")).rejects.toThrow(
      "MAX_ATTEMPTS must be a positive integer. Copy .env.worker.example to .env.worker.",
    );
    expect(createContainer).not.toHaveBeenCalled();
  });

  it("does not start when SES_FROM_ADDRESS is not set", async () => {
    vi.stubEnv("SES_FROM_ADDRESS", undefined);

    await expect(import("../../src/worker/main.ts")).rejects.toThrow(
      "SES_FROM_ADDRESS is not set. Copy .env.worker.example to .env.worker.",
    );
    expect(createContainer).not.toHaveBeenCalled();
  });
});
