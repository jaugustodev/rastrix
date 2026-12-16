import { CHAT_ROLES } from "../../domain/chat/chat-message.entity.ts";

const jsonContent = (ref: string) => ({
  "application/json": { schema: { $ref: `#/components/schemas/${ref}` } },
});

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Rastrix Agent API",
    version: "0.1.0",
    description:
      "Rastrix agent: connects LLMs to observability data, knowledge base and team tools to find the root cause of incidents.",
  },
  paths: {
    "/chat": {
      post: {
        summary: "Send a chat message",
        description:
          "Searches the knowledge base with the last message, then sends the conversation and the chunks found " +
          "to the chat model. The answer cites the files it used, or says that the knowledge base does not have it. " +
          "The last message must be from the user.",
        tags: ["Chat"],
        requestBody: {
          required: true,
          content: jsonContent("SendChatMessageRequest"),
        },
        responses: {
          "200": {
            description: "The answer of the chat model.",
            content: jsonContent("ChatAnswer"),
          },
          "400": {
            description: "The request body is invalid, or the last message is not from the user.",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/ValidationErrorResponse" },
                    { $ref: "#/components/schemas/ErrorResponse" },
                  ],
                },
              },
            },
          },
          "502": {
            description: "The chat model or the embedding model failed.",
            content: jsonContent("ErrorResponse"),
          },
          "503": {
            description: "The knowledge base database failed.",
            content: jsonContent("ErrorResponse"),
          },
        },
      },
    },
    "/embeddings": {
      post: {
        summary: "Create an embedding",
        description:
          "Turns a text into an embedding (a list of numbers) with the embedding model set in EMBEDDING_MODEL.",
        tags: ["Knowledge"],
        requestBody: {
          required: true,
          content: jsonContent("CreateEmbeddingRequest"),
        },
        responses: {
          "200": {
            description: "The embedding of the text.",
            content: jsonContent("EmbeddingResponse"),
          },
          "400": {
            description: "The request body is invalid.",
            content: jsonContent("ValidationErrorResponse"),
          },
          "502": {
            description: "The embedding model failed.",
            content: jsonContent("ErrorResponse"),
          },
        },
      },
    },
    "/knowledge/search": {
      post: {
        summary: "Search the knowledge base",
        description:
          "Finds the chunks that best match the text, by meaning and by words (hybrid search). " +
          "It does not call the chat model, so it shows what /chat receives from the knowledge base.",
        tags: ["Knowledge"],
        requestBody: {
          required: true,
          content: jsonContent("SearchKnowledgeRequest"),
        },
        responses: {
          "200": {
            description: "The chunks found, the best first. The list is empty when nothing matches.",
            content: jsonContent("SearchKnowledgeResponse"),
          },
          "400": {
            description: "The request body is invalid.",
            content: jsonContent("ValidationErrorResponse"),
          },
          "502": {
            description: "The embedding model failed.",
            content: jsonContent("ErrorResponse"),
          },
          "503": {
            description: "The knowledge base database failed.",
            content: jsonContent("ErrorResponse"),
          },
        },
      },
    },
  },
  components: {
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string", example: "The last message must be from the user" },
        },
        required: ["error"],
      },
      ValidationErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string", example: "Invalid request" },
          details: {
            type: "object",
            properties: {
              formErrors: { type: "array", items: { type: "string" } },
              fieldErrors: {
                type: "object",
                additionalProperties: { type: "array", items: { type: "string" } },
                example: { messages: ["Too small: expected array to have >=1 items"] },
              },
            },
          },
        },
        required: ["error", "details"],
      },
      ChatRole: {
        type: "string",
        enum: CHAT_ROLES,
      },
      ChatMessageInput: {
        type: "object",
        properties: {
          role: { $ref: "#/components/schemas/ChatRole" },
          content: {
            type: "string",
            minLength: 1,
            maxLength: 10_000,
            example: "Why is the p95 latency of the checkout service high?",
          },
        },
        required: ["role", "content"],
      },
      SendChatMessageRequest: {
        type: "object",
        properties: {
          messages: {
            type: "array",
            minItems: 1,
            maxItems: 50,
            items: { $ref: "#/components/schemas/ChatMessageInput" },
          },
        },
        required: ["messages"],
      },
      ChatAnswer: {
        type: "object",
        properties: {
          role: { type: "string", const: "assistant" },
          content: { type: "string", example: "The p95 latency went up after the last deploy..." },
          model: {
            type: "string",
            description: "The model that wrote the answer.",
            example: "openrouter/free",
          },
        },
        required: ["role", "content"],
      },
      CreateEmbeddingRequest: {
        type: "object",
        properties: {
          text: {
            type: "string",
            minLength: 1,
            maxLength: 10_000,
            example: "The checkout pod restarted because it ran out of memory.",
          },
        },
        required: ["text"],
      },
      EmbeddingResponse: {
        type: "object",
        properties: {
          dimensions: { type: "integer", example: 1536 },
          embedding: {
            type: "array",
            items: { type: "number" },
            example: [0.0123, -0.0456, 0.0789],
          },
        },
        required: ["dimensions", "embedding"],
      },
      SearchKnowledgeRequest: {
        type: "object",
        properties: {
          text: {
            type: "string",
            minLength: 1,
            maxLength: 10_000,
            example: "connect ECONNREFUSED 10.0.3.12:5432",
          },
        },
        required: ["text"],
      },
      SearchResult: {
        type: "object",
        properties: {
          documentId: {
            type: "string",
            example: "postmortems/2026-10-02-postgres-down-connection-refused.md",
          },
          position: { type: "integer", description: "Place of the chunk inside the document.", example: 2 },
          score: {
            type: "number",
            description: "Points from joining the two searches. Only good for ordering the results.",
            example: 0.0328,
          },
          similarity: {
            type: ["number", "null"],
            description: "Similarity by meaning, up to 1. It is null when only the word search found the chunk.",
            example: 0.33,
          },
          content: { type: "string", example: "Logs: `Unhandled error` with `connect ECONNREFUSED`..." },
        },
        required: ["documentId", "position", "score", "similarity", "content"],
      },
      SearchKnowledgeResponse: {
        type: "object",
        properties: {
          results: { type: "array", items: { $ref: "#/components/schemas/SearchResult" } },
        },
        required: ["results"],
      },
    },
  },
};
