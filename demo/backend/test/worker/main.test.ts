import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createContainer, start, info } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  start: vi.fn(),
  info: vi.fn(),
}));

vi.mock("../../src/worker/container.ts", () => ({ createContainer }));
vi.mock("../../src/infra/observability/logger.ts", () => ({ logger: { info } }));

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ consumers: [{ start }, { start }] });
    start.mockResolvedValue(undefined);
    vi.stubEnv("DATABASE_URL", "postgresql://rastrix:rastrix@localhost:5432/notifications");
    vi.stubEnv("EMAIL_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email");
    vi.stubEnv("SMS_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms");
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
    });
    expect(start).toHaveBeenCalledTimes(2);
    expect(info).toHaveBeenCalledWith("Worker is reading the notification queues");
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
});
