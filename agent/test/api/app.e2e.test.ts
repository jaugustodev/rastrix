import type { Pool } from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { openApiDocument } from "../../src/api/docs/openapi.ts";
import { createContainer } from "../../src/container.ts";
import { config } from "../../src/shared/config.ts";
import type { Config } from "../../src/shared/config.ts";

interface SentRequest {
  path: string;
  body: unknown;
}

function fakeOpenRouter(chatStatus: number, chatBody: unknown) {
  const sent: SentRequest[] = [];

  vi.stubGlobal("fetch", async (input: Request | string | URL) => {
    if (!(input instanceof Request)) {
      throw new Error("Expected the SDK to call fetch with a Request");
    }

    const path = new URL(input.url).pathname;
    sent.push({ path, body: await input.json() });

    const isEmbedding = path.endsWith("/embeddings");
    return new Response(JSON.stringify(isEmbedding ? embeddingBody : chatBody), {
      status: isEmbedding ? 200 : chatStatus,
      headers: { "Content-Type": "application/json" },
    });
  });

  return sent;
}

function fakePostgres(pool: Pool, rows: object[]) {
  return vi.spyOn(pool, "query").mockImplementation(async () => ({ rows }));
}

function failPostgres(pool: Pool) {
  return vi.spyOn(pool, "query").mockImplementation(async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:5433");
  });
}

const testConfig: Config = {
  ...config,
  chat: { systemPrompt: "You are Rastrix." },
  openRouter: {
    ...config.openRouter,
    apiKey: "test-key",
    models: ["model-a:free", "model-b:free"],
  },
  embedding: { ...config.embedding, model: "test-embedding", dimensions: 3 },
};

const embeddingBody = {
  object: "list",
  model: "test-embedding",
  data: [{ object: "embedding", index: 0, embedding: [0.1, 0.2, 0.3] }],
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

const diskChunk = {
  document_id: "postmortems/disk.md",
  position: 0,
  content: "The disk filled up.",
  similarity: 0.5,
};

describe("POST /chat (whole app, OpenRouter faked at the HTTP level and Postgres at the pool)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the answer and the model that wrote it", async () => {
    fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer(testConfig);
    fakePostgres(pool, []);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: "assistant", content: "Hello!", model: "model-b:free" });
  });

  it("searches with the question and sends the chunks found to the model", async () => {
    const sent = fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer(testConfig);
    fakePostgres(pool, [diskChunk]);

    await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Did the disk ever fill up?" }] });

    expect(sent).toHaveLength(2);
    expect(sent[0]?.path).toMatch(/\/embeddings$/);
    expect(sent[0]?.body).toMatchObject({ input: ["Did the disk ever fill up?"] });
    expect(sent[1]?.path).toMatch(/\/chat\/completions$/);
    expect(sent[1]?.body).toMatchObject({
      messages: [
        {
          role: "system",
          content:
            "You are Rastrix.\n\nKnowledge base documents for this question:\n\n" +
            '<document source="postmortems/disk.md">\nThe disk filled up.\n</document>',
        },
        { role: "user", content: "Did the disk ever fill up?" },
      ],
    });
  });

  it("sends the routing settings to OpenRouter", async () => {
    const sent = fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer({
      ...testConfig,
      openRouter: {
        ...testConfig.openRouter,
        provider: { sort: { by: "price", partition: "none" } },
      },
    });
    fakePostgres(pool, []);

    await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(sent.at(-1)?.body).toMatchObject({
      models: ["model-a:free", "model-b:free"],
      temperature: testConfig.openRouter.temperature,
      max_completion_tokens: testConfig.openRouter.maxTokens,
      provider: { sort: { by: "price", partition: "none" } },
      stream: false,
    });
  });

  it("returns 502 telling the user to check the key when the API key is invalid", async () => {
    fakeOpenRouter(401, { error: { code: 401, message: "No auth credentials found" } });
    const { app, pool } = createContainer(testConfig);
    fakePostgres(pool, []);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(502);
    expect(res.body).toEqual({
      error: "Invalid OpenRouter API key. Check OPENROUTER_API_KEY in agent/.env.",
    });
  });

  it("returns 503 without calling the chat model when the knowledge base is down", async () => {
    const sent = fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer(testConfig);
    failPostgres(pool);

    const res = await request(app)
      .post("/chat")
      .send({ messages: [{ role: "user", content: "Hi" }] });

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "The knowledge base search by meaning failed" });
    expect(sent.some(({ path }) => path.endsWith("/chat/completions"))).toBe(false);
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
});

describe("POST /knowledge/search (whole app, OpenRouter faked at the HTTP level and Postgres at the pool)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("embeds the text, searches both ways and returns the chunks found", async () => {
    const sent = fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer(testConfig);
    fakePostgres(pool, [diskChunk]);

    const res = await request(app).post("/knowledge/search").send({ text: "disk full" });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toMatchObject({ input: ["disk full"] });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      results: [
        {
          documentId: "postmortems/disk.md",
          position: 0,
          score: 2 / 61,
          similarity: 0.5,
          content: "The disk filled up.",
        },
      ],
    });
  });

  it("returns 503 when the knowledge base is down", async () => {
    fakeOpenRouter(200, successBody);
    const { app, pool } = createContainer(testConfig);
    failPostgres(pool);

    const res = await request(app).post("/knowledge/search").send({ text: "disk full" });

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "The knowledge base search by meaning failed" });
  });
});

describe("POST /embeddings (whole app, OpenRouter faked at the HTTP level)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the embedding of the text", async () => {
    fakeOpenRouter(200, successBody);
    const { app } = createContainer(testConfig);

    const res = await request(app).post("/embeddings").send({ text: "disk full" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ dimensions: 3, embedding: [0.1, 0.2, 0.3] });
  });
});

describe("API docs and unknown routes (whole app)", () => {
  it("serves the OpenAPI document", async () => {
    const { app } = createContainer(testConfig);

    const res = await request(app).get("/openapi.json");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(openApiDocument);
  });

  it("serves the API reference page", async () => {
    const { app } = createContainer(testConfig);

    const res = await request(app).get("/docs");

    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
  });

  it("returns 404 for an unknown route", async () => {
    const { app } = createContainer(testConfig);

    const res = await request(app).get("/unknown");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Route not found" });
  });
});
