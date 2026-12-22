import { describe, it, expect } from "vitest";
import request from "supertest";
import { createContainer } from "../../src/api/container.ts";

const { app } = createContainer({ port: 0, database: { url: "" }, queues: { email: "", sms: "" } });

describe("GET /openapi.json", () => {
  it("documents every notification route", async () => {
    const res = await request(app).get("/openapi.json");

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.paths["/notifications"])).toEqual(["post", "get"]);
    expect(Object.keys(res.body.paths["/notifications/{id}"])).toEqual(["get"]);
  });

  it("documents the health check", async () => {
    const res = await request(app).get("/openapi.json");

    expect(Object.keys(res.body.paths["/health"])).toEqual(["get"]);
    expect(Object.keys(res.body.paths["/health"].get.responses)).toEqual(["200"]);
  });

  it("documents the 202 response of POST /notifications", async () => {
    const res = await request(app).get("/openapi.json");

    expect(Object.keys(res.body.paths["/notifications"].post.responses)).toEqual(["202", "400"]);
  });
});
