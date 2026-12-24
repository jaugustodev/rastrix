import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createContainer, listen, close, end, info, onShutdown } = vi.hoisted(() => ({
  createContainer: vi.fn(),
  listen: vi.fn(),
  close: vi.fn(),
  end: vi.fn(),
  info: vi.fn(),
  onShutdown: vi.fn(),
}));

vi.mock("../../src/api/container.ts", () => ({ createContainer }));
vi.mock("../../src/infra/observability/logger.ts", () => ({ logger: { info } }));
vi.mock("../../src/infra/process/graceful-shutdown.ts", () => ({ onShutdown }));

describe("main", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    createContainer.mockReturnValue({ app: { listen }, pool: { end } });
    listen.mockImplementation((_port: number, onListening: () => void) => {
      onListening();
      return { close };
    });
    close.mockImplementation((callback: (error?: Error) => void) => callback());
    end.mockResolvedValue(undefined);
    vi.stubEnv("PORT", "3010");
    vi.stubEnv("DATABASE_URL", "postgresql://rastrix:rastrix@localhost:5432/notifications");
    vi.stubEnv("EMAIL_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email");
    vi.stubEnv("SMS_QUEUE_URL", "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("starts the server on the configured port with the database and queues from the environment", async () => {
    await import("../../src/api/main.ts");

    expect(createContainer).toHaveBeenCalledWith({
      port: 3010,
      database: { url: "postgresql://rastrix:rastrix@localhost:5432/notifications" },
      queues: {
        email: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-email",
        sms: "https://sqs.us-east-1.amazonaws.com/123456789012/rastrix-demo-sms",
      },
    });
    expect(listen).toHaveBeenCalledWith(3010, expect.any(Function));
    expect(info).toHaveBeenCalledWith("Server running at http://localhost:3010");
  });

  it("on shutdown, stops taking requests and then closes the database pool", async () => {
    const order: string[] = [];
    close.mockImplementation((callback: (error?: Error) => void) => {
      order.push("close");
      callback();
    });
    end.mockImplementation(async () => {
      order.push("end");
    });
    await import("../../src/api/main.ts");

    const [stop] = onShutdown.mock.calls[0] as [() => Promise<void>];
    await stop();

    expect(order).toEqual(["close", "end"]);
  });

  it("on shutdown, fails when the server cannot be closed", async () => {
    close.mockImplementation((callback: (error?: Error) => void) => callback(new Error("Server is not running.")));
    await import("../../src/api/main.ts");

    const [stop] = onShutdown.mock.calls[0] as [() => Promise<void>];

    await expect(stop()).rejects.toThrow("Server is not running.");
    expect(end).not.toHaveBeenCalled();
  });

  it.each([
    { description: "empty", url: "" },
    { description: "not set", url: undefined },
  ])("does not start when DATABASE_URL is $description", async ({ url }) => {
    vi.stubEnv("DATABASE_URL", url);

    await expect(import("../../src/api/main.ts")).rejects.toThrow("DATABASE_URL is not set. Copy .env.api.example to .env.api.");
    expect(createContainer).not.toHaveBeenCalled();
  });

  it.each(["EMAIL_QUEUE_URL", "SMS_QUEUE_URL"])("does not start when %s is not set", async (name) => {
    vi.stubEnv(name, undefined);

    await expect(import("../../src/api/main.ts")).rejects.toThrow(
      "EMAIL_QUEUE_URL and SMS_QUEUE_URL must be set. Copy .env.api.example to .env.api.",
    );
    expect(createContainer).not.toHaveBeenCalled();
  });

  it("uses port 3000 when PORT is not set", async () => {
    vi.stubEnv("PORT", undefined);

    await import("../../src/api/main.ts");

    expect(listen).toHaveBeenCalledWith(3000, expect.any(Function));
  });

  it.each(["abc", "0", "-1", "2.5"])("does not start when PORT is %s", async (port) => {
    vi.stubEnv("PORT", port);

    await expect(import("../../src/api/main.ts")).rejects.toThrow(`Invalid PORT: "${port}"`);
    expect(createContainer).not.toHaveBeenCalled();
  });
});
