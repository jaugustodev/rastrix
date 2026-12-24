import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import request from "supertest";
import type { Express } from "express";
import type { Pool } from "pg";
import { createTestDatabase } from "../postgres/test-database.ts";
import type { NotificationQueue } from "../../../src/application/contracts/notification/notification-queue.ts";
import { createContainer } from "../../../src/api/container.ts";

const queue = vi.hoisted(() => ({ enqueue: vi.fn<NotificationQueue["enqueue"]>() }));

vi.mock("../../../src/infra/sqs/sqs-notification.queue.ts", () => ({
  SqsNotificationQueue: class {
    enqueue = queue.enqueue;
  },
}));

describe("Notifications API (wired by the container, real Postgres)", () => {
  let app: Express;
  let pool: Pool;

  beforeAll(async () => {
    const url = await createTestDatabase("api");
    ({ app, pool } = createContainer({ port: 0, database: { url }, queues: { email: "", sms: "" } }));
  });

  beforeEach(async () => {
    vi.resetAllMocks();
    queue.enqueue.mockResolvedValue(undefined);
    await pool.query("TRUNCATE notifications CASCADE");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("accepts an email, stores it as pending and puts it in the queue", async () => {
    const created = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });

    expect(created.status).toBe(202);
    expect(created.body.status).toBe("pending");
    expect(queue.enqueue).toHaveBeenCalledWith(expect.objectContaining({ id: created.body.id }));

    const found = await request(app).get(`/notifications/${created.body.id}`);
    expect(found.status).toBe(200);
    expect(found.body).toEqual(created.body);

    const listed = await request(app).get("/notifications?channel=email");
    expect(listed.body).toEqual([created.body]);
  });

  it("accepts an sms", async () => {
    const sms = await request(app)
      .post("/notifications")
      .send({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });

    expect(sms.status).toBe(202);
  });

  it("still answers 202 when the queue fails, and the notification stays pending", async () => {
    queue.enqueue.mockRejectedValue(new Error("Could not load credentials from any providers"));

    const created = await request(app)
      .post("/notifications")
      .send({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });

    expect(created.status).toBe(202);
    const found = await request(app).get(`/notifications/${created.body.id}`);
    expect(found.body.status).toBe("pending");
  });

  it("returns 400 for an invalid body", async () => {
    const res = await request(app).post("/notifications").send({ channel: "email" });

    expect(res.status).toBe(400);
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(app).get("/notifications/unknown-id");

    expect(res.status).toBe(404);
  });

  it("accepts an email with html and stores the sanitized html", async () => {
    const created = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      html: "<p>Hello!</p><script>steal()</script>",
    });

    expect(created.status).toBe(202);
    expect(created.body.html).toBe("<p>Hello!</p>");
    expect((await request(app).get(`/notifications/${created.body.id}`)).body.html).toBe("<p>Hello!</p>");
  });

  it("rejects an email whose html has nothing safe in it", async () => {
    const created = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      html: "<script>steal()</script>",
    });

    expect(created.status).toBe(400);
    expect(created.body.error).toBe("Html must not be empty");
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("accepts an html at the 28 MB limit, with quotes and accents that take more than one byte", async () => {
    const block = '<p style="color:#0f172a">Olá, Ana! Seu pedido está a caminho.</p>';
    const html = block.repeat(Math.floor(28_000_000 / Buffer.byteLength(block)));

    const created = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      html,
    });

    expect(Buffer.byteLength(html)).toBeGreaterThan(27_900_000);
    expect(created.status).toBe(202);
    expect((await request(app).get(`/notifications/${created.body.id}`)).body.html).toBe(created.body.html);
  }, 30_000);

  it("returns 400 for an html over 28 MB", async () => {
    const res = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
      html: "á".repeat(14_000_001),
    });

    expect(res.status).toBe(400);
    expect(res.body.details.fieldErrors.html).toEqual(["Html must be at most 28 MB"]);
    expect(queue.enqueue).not.toHaveBeenCalled();
  });
});
