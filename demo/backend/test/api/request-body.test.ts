import { describe, it, expect } from "vitest";
import request from "supertest";
import { createContainer } from "../../src/api/container.ts";

const { app } = createContainer({ port: 0, database: { url: "" }, queues: { email: "", sms: "" } });

describe("request body", () => {
  it("returns 400 when the body is not valid JSON", async () => {
    const res = await request(app)
      .post("/notifications")
      .set("Content-Type", "application/json")
      .send('{"channel": "email",');

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it("returns 413 when the body is larger than 40 MB", async () => {
    const res = await request(app)
      .post("/notifications")
      .send({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!", html: "a".repeat(42_000_000) });

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: "request entity too large" });
  });
});
