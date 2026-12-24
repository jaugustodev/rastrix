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
        description: "Answers 200 while the API process is running. The load balancer uses it to decide if a task gets traffic.",
        tags: ["Health"],
        responses: {
          "200": {
            description: "The API is running.",
            content: jsonContent("HealthResponse"),
          },
        },
      },
    },
    "/notifications": {
      post: {
        summary: "Send a notification",
        description:
          "Validates the request, stores the notification as pending and puts it in the queue of its channel. " +
          "A worker sends it later and stores the result, so look it up by id to see if it was sent.",
        tags: ["Notifications"],
        requestBody: {
          required: true,
          content: jsonContent("SendNotificationRequest"),
        },
        responses: {
          "202": {
            description: "The notification was accepted and is pending.",
            content: jsonContent("Notification"),
          },
          "400": {
            description: "The request body is invalid.",
            content: jsonContent("ValidationErrorResponse"),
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
          status: { type: "string", const: "ok" },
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
          html: {
            type: "string",
            minLength: 1,
            description: "Optional HTML version of the email, at most 28 MB in UTF-8 so the message fits the 40 MB SES limit. It is sanitized before it is saved; message is the plain text version.",
            example: "<p>Hello!</p>",
          },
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
      SendNotificationRequest: {
        oneOf: [
          { $ref: "#/components/schemas/SendEmailRequest" },
          { $ref: "#/components/schemas/SendSmsRequest" },
        ],
        discriminator: {
          propertyName: "channel",
          mapping: {
            email: "#/components/schemas/SendEmailRequest",
            sms: "#/components/schemas/SendSmsRequest",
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
          html: { type: "string", description: "Only for email, already sanitized.", example: "<p>Hello!</p>" },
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
