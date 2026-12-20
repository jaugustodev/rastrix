import { describe, it, expect } from "vitest";
import request from "supertest";
import { createContainer } from "../../src/api/container.ts";

const { app } = createContainer();

describe("GET /openapi.json", () => {
  it("documents every notification route", async () => {
    const res = await request(app).get("/openapi.json");

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.paths["/notifications"])).toEqual(["post", "get"]);
    expect(Object.keys(res.body.paths["/notifications/{id}"])).toEqual(["get"]);
  });

  it("documents the 201 and 502 responses of POST /notifications", async () => {
    const res = await request(app).get("/openapi.json");

    expect(Object.keys(res.body.paths["/notifications"].post.responses)).toEqual(["201", "400", "502"]);
  });
});
