import { CHANNELS, NOTIFICATION_STATUSES } from "../../domain/notification/notification.entity.ts";

const jsonContent = (ref: string) => ({
  "application/json": { schema: { $ref: `#/components/schemas/${ref}` } },
});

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
            content: jsonContent("HealthResponse"),
          },
        },
      },
    },
    "/notifications": {
      post: {
        summary: "Send a notification",
        description:
          "Validates the request, sends it through the provider of the channel (simulated) and stores the result. " +
          "Returns 201 when it was sent and 502 when the provider failed.",
        tags: ["Notifications"],
        requestBody: {
          required: true,
          content: jsonContent("SendNotificationRequest"),
        },
        responses: {
          "201": {
            description: "The notification was sent.",
            content: jsonContent("Notification"),
          },
          "400": {
            description: "The request body is invalid.",
            content: jsonContent("ValidationErrorResponse"),
          },
          "502": {
            description: "The provider failed. The notification was stored with status failed.",
            content: jsonContent("Notification"),
          },
        },
      },
      get: {
        summary: "List notifications",
        description: "Returns stored notifications, oldest first. Filters are optional.",
        tags: ["Notifications"],
        parameters: [
          {
            name: "channel",
            in: "query",
            required: false,
            schema: { $ref: "#/components/schemas/Channel" },
          },
          {
            name: "status",
            in: "query",
            required: false,
            schema: { $ref: "#/components/schemas/NotificationStatus" },
          },
        ],
        responses: {
          "200": {
            description: "The matching notifications.",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Notification" } },
              },
            },
          },
          "400": {
            description: "A filter has an invalid value.",
            content: jsonContent("ValidationErrorResponse"),
          },
        },
      },
    },
    "/notifications/{id}": {
      get: {
        summary: "Get a notification",
        tags: ["Notifications"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "The notification.",
            content: jsonContent("Notification"),
          },
          "404": {
            description: "No notification with this id.",
            content: jsonContent("ErrorResponse"),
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
                example: { recipient: ["Invalid email address"] },
              },
            },
          },
        },
        required: ["error", "details"],
      },
      Channel: {
        type: "string",
        enum: CHANNELS,
      },
      NotificationStatus: {
        type: "string",
        enum: NOTIFICATION_STATUSES,
      },
      SendEmailRequest: {
        type: "object",
        properties: {
          channel: { type: "string", const: "email" },
          recipient: { type: "string", format: "email", example: "ana@example.com" },
          subject: { type: "string", minLength: 1, maxLength: 200, example: "Welcome" },
          message: { type: "string", minLength: 1, maxLength: 1000, example: "Hello!" },
        },
        required: ["channel", "recipient", "subject", "message"],
      },
      SendSmsRequest: {
        type: "object",
        properties: {
          channel: { type: "string", const: "sms" },
          recipient: {
            type: "string",
            description: "Phone number in E.164 format.",
            example: "+5511999999999",
          },
          message: { type: "string", minLength: 1, maxLength: 1000, example: "Your code is 1234" },
        },
        required: ["channel", "recipient", "message"],
      },
      SendPushRequest: {
        type: "object",
        properties: {
          channel: { type: "string", const: "push" },
          recipient: { type: "string", description: "Device token.", example: "device-token-abc" },
          message: { type: "string", minLength: 1, maxLength: 1000, example: "You have a new message" },
        },
        required: ["channel", "recipient", "message"],
      },
      SendNotificationRequest: {
        oneOf: [
          { $ref: "#/components/schemas/SendEmailRequest" },
          { $ref: "#/components/schemas/SendSmsRequest" },
          { $ref: "#/components/schemas/SendPushRequest" },
        ],
        discriminator: {
          propertyName: "channel",
          mapping: {
            email: "#/components/schemas/SendEmailRequest",
            sms: "#/components/schemas/SendSmsRequest",
            push: "#/components/schemas/SendPushRequest",
          },
        },
      },
      Notification: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          channel: { $ref: "#/components/schemas/Channel" },
          recipient: { type: "string", example: "ana@example.com" },
          subject: { type: "string", description: "Only for email.", example: "Welcome" },
          message: { type: "string", example: "Hello!" },
          status: { $ref: "#/components/schemas/NotificationStatus" },
          failureReason: {
            type: "string",
            description: "Only when status is failed.",
            example: "Provider unavailable",
          },
          createdAt: { type: "string", format: "date-time" },
          sentAt: { type: "string", format: "date-time", description: "Only when status is sent." },
        },
        required: ["id", "channel", "recipient", "message", "status", "createdAt"],
      },
    },
  },
};
