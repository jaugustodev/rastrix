import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import type { Express } from "express";
import type { Pool } from "pg";
import { createContainer } from "../../../src/api/container.ts";
import { config } from "../../../src/api/config.ts";
import { createTestDatabase } from "../postgres/test-database.ts";

describe("Notifications API (wired by the container, real Postgres)", () => {
  let app: Express;
  let pool: Pool;

  beforeAll(async () => {
    const url = await createTestDatabase("api");
    ({ app, pool } = createContainer({ ...config, database: { url } }));
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE notifications");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("sends an email, then finds it by id and in the list", async () => {
    const created = await request(app).post("/notifications").send({
      channel: "email",
      recipient: "ana@example.com",
      subject: "Welcome",
      message: "Hello!",
    });

    expect(created.status).toBe(201);
    expect(created.body.status).toBe("sent");

    const found = await request(app).get(`/notifications/${created.body.id}`);
    expect(found.status).toBe(200);
    expect(found.body).toEqual(created.body);

    const listed = await request(app).get("/notifications?channel=email");
    expect(listed.body).toEqual([created.body]);
  });

  it("sends through every channel", async () => {
    const sms = await request(app)
      .post("/notifications")
      .send({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });
    const push = await request(app)
      .post("/notifications")
      .send({ channel: "push", recipient: "device-token-abc", message: "New message" });

    expect(sms.status).toBe(201);
    expect(push.status).toBe(201);
  });

  it("returns 400 for an invalid body", async () => {
    const res = await request(app).post("/notifications").send({ channel: "email" });

    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown id", async () => {
    const res = await request(app).get("/notifications/unknown-id");

    expect(res.status).toBe(404);
  });
});
