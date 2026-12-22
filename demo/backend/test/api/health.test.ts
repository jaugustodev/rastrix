import { describe, it, expect } from "vitest";
import request from "supertest";
import { createContainer } from "../../src/api/container.ts";

const { app } = createContainer({ port: 0, database: { url: "" }, queues: { email: "", sms: "" } });

describe("GET /health", () => {
  it("answers 200 with status ok", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
