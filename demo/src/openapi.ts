export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Rastrix Demo API",
    version: "0.1.0",
    description:
      "Sample API that breaks on purpose, so the Rastrix agent can find the root cause of incidents.",
  },
  paths: {
    "/health": {
      get: {
        summary: "Health check",
        description: "Returns ok when the API is running.",
        tags: ["Health"],
        responses: {
          "200": {
            description: "The API is up.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthResponse" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      HealthResponse: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["ok"], example: "ok" },
        },
        required: ["status"],
      },
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string", example: "Route not found" },
        },
        required: ["error"],
      },
    },
  },
};
