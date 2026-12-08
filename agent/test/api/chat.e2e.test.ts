import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createContainer } from "../../src/container.ts";
import { config } from "../../src/shared/config.ts";
import type { Config } from "../../src/shared/config.ts";

function fakeOpenRouter(status: number, body: unknown) {
  const fetchMock = vi.fn(
    async (_input: Request | string | URL, _init?: RequestInit) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function sentBody(fetchMock: ReturnType<typeof fakeOpenRouter>) {
  const input = fetchMock.mock.calls[0]?.[0];
  if (!(input instanceof Request)) {
    throw new Error("Expected the SDK to call fetch with a Request");
  }
  return input.json();
}

const testConfig: Config = {
  ...config,
  chat: { systemPrompt: "You are Rastrix." },
  openRouter: {
    ...config.openRouter,
    apiKey: "test-key",
    models: ["model-a:free", "model-b:free"],
  },
};

const successBody = {
  id: "gen-123",
  object: "chat.completion",
  created: 1_800_000_000,
  model: "model-b:free",
  system_fingerprint: null,
  choices: [
    {
      index: 0,
      finish_reason: "stop",
      message: { role: "assistant", content: "Hello!" },
    },
  ],
};

describe("POST /chat (whole app, OpenRouter faked at the HTTP level)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the answer and the model that wrote it", async () => {
    fakeOpenRouter(200, successBody);
    const { app } = createContainer(testConfig);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: "assistant", content: "Hello!", model: "model-b:free" });
  });

  it("sends the routing settings to OpenRouter", async () => {
    const fetchMock = fakeOpenRouter(200, successBody);
    const { app } = createContainer({
      ...testConfig,
      openRouter: {
        ...testConfig.openRouter,
        provider: { sort: { by: "price", partition: "none" } },
      },
    });

    await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(await sentBody(fetchMock)).toMatchObject({
      models: ["model-a:free", "model-b:free"],
      messages: [
        { role: "system", content: "You are Rastrix." },
        { role: "user", content: "Hi" },
      ],
      temperature: testConfig.openRouter.temperature,
      max_completion_tokens: testConfig.openRouter.maxTokens,
      provider: { sort: { by: "price", partition: "none" } },
      stream: false,
    });
  });

  it("returns 502 telling the user to check the key when the API key is invalid", async () => {
    fakeOpenRouter(401, { error: { code: 401, message: "No auth credentials found" } });
    const { app } = createContainer(testConfig);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({
      error: "Invalid OpenRouter API key. Check OPENROUTER_API_KEY in agent/.env.",
    });
  });

  it("returns 400 when the last message is not from the user", async () => {
    fakeOpenRouter(200, successBody);
    const { app } = createContainer(testConfig);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "assistant", content: "Hi" }] });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "The last message must be from the user" });
  });

  it("returns 404 for an unknown route", async () => {
    const { app } = createContainer(testConfig);

    const res = await request(app).get("/unknown");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route not found" });
  });
});