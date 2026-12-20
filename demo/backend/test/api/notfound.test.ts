import { describe, it, expect } from "vitest"
import request from "supertest"
import { createContainer } from "../../src/api/container.ts";

const { app } = createContainer({ port: 0, database: { url: "" }, queues: { email: "", sms: "" } });

describe("GET /teste1", () => {
    it("returns 404 and status Route not found",  async () => {
        const res = await request(app).get("/teste1");
        expect(res.status).toBe(404);
        expect(res.body).toEqual({ error: "Route not found" });
    })
})