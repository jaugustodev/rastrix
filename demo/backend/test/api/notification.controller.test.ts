import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";
import { NotificationController } from "../../src/api/controllers/notification.controller.ts";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import { Notification } from "../../src/domain/notification/notification.entity.ts";
import { NotificationNotFoundError } from "../../src/domain/notification/notification.errors.ts";

const validEmail = {
  channel: "email",
  recipient: "ana@example.com",
  subject: "Welcome",
  message: "Hello!",
};

const validSms = {
  channel: "sms",
  recipient: "+5511999999999",
  message: "Your code is 1234",
};

function makeEmailNotification(): Notification {
  return Notification.create({
    channel: "email",
    recipient: "ana@example.com",
    subject: "Welcome",
    message: "Hello!",
  });
}

describe("NotificationController", () => {
  const sendNotification = { execute: vi.fn() };
  const getNotification = { execute: vi.fn() };
  const listNotifications = { execute: vi.fn() };
  let app: express.Express;

  beforeEach(() => {
    vi.resetAllMocks();

    const controller = new NotificationController(sendNotification, getNotification, listNotifications);

    app = express();
    app.use(express.json());
    app.post("/notifications", controller.send);
    app.get("/notifications", controller.list);
    app.get("/notifications/:id", controller.getById);
    app.use(createErrorHandler({ info: vi.fn(), error: vi.fn() }));
  });

  describe("POST /notifications", () => {
    it("passes the validated body to the use case and returns 201 when sent", async () => {
      const notification = makeEmailNotification();
      notification.markAsSent();
      sendNotification.execute.mockResolvedValue(notification);

      const res = await request(app).post("/notifications").send(validEmail);

      expect(sendNotification.execute).toHaveBeenCalledWith(validEmail);
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: notification.id,
        channel: "email",
        recipient: "ana@example.com",
        subject: "Welcome",
        message: "Hello!",
        status: "sent",
        createdAt: notification.createdAt.toISOString(),
        sentAt: notification.sentAt?.toISOString(),
      });
      expect(res.body).not.toHaveProperty("failureReason");
    });

    it("returns 502 with the failure reason when the notification failed", async () => {
      const notification = makeEmailNotification();
      notification.markAsFailed("Provider unavailable");
      sendNotification.execute.mockResolvedValue(notification);

      const res = await request(app).post("/notifications").send(validEmail);

      expect(res.status).toBe(502);
      expect(res.body).toEqual({
        id: notification.id,
        channel: "email",
        recipient: "ana@example.com",
        subject: "Welcome",
        message: "Hello!",
        status: "failed",
        failureReason: "Provider unavailable",
        createdAt: notification.createdAt.toISOString(),
      });
      expect(res.body).not.toHaveProperty("sentAt");
    });

    it("returns 400 when the email recipient is not an email", async () => {
      const res = await request(app)
        .post("/notifications")
        .send({ ...validEmail, recipient: "not-an-email" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid request");
      expect(res.body.details.fieldErrors.recipient).toBeDefined();
      expect(sendNotification.execute).not.toHaveBeenCalled();
    });

    it("returns 400 when an email has no subject", async () => {
      const { subject: _subject, ...withoutSubject } = validEmail;

      const res = await request(app).post("/notifications").send(withoutSubject);

      expect(res.status).toBe(400);
      expect(res.body.details.fieldErrors.subject).toBeDefined();
    });

    it("returns 400 when the sms recipient is not in E.164 format", async () => {
      const res = await request(app)
        .post("/notifications")
        .send({ ...validSms, recipient: "11 99999-9999" });

      expect(res.status).toBe(400);
      expect(res.body.details.fieldErrors.recipient).toBeDefined();
    });

    it("returns 400 for an unknown channel", async () => {
      const res = await request(app)
        .post("/notifications")
        .send({ ...validSms, channel: "fax" });

      expect(res.status).toBe(400);
      expect(res.body.details.fieldErrors.channel).toBeDefined();
    });

    it("returns 400 when the message is blank", async () => {
      const res = await request(app)
        .post("/notifications")
        .send({ ...validSms, message: "   " });

      expect(res.status).toBe(400);
      expect(res.body.details.fieldErrors.message).toBeDefined();
    });
  });

  describe("GET /notifications/:id", () => {
    it("returns the notification found by the use case", async () => {
      const notification = makeEmailNotification();
      getNotification.execute.mockResolvedValue(notification);

      const res = await request(app).get(`/notifications/${notification.id}`);

      expect(getNotification.execute).toHaveBeenCalledWith(notification.id);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: notification.id,
        channel: "email",
        recipient: "ana@example.com",
        subject: "Welcome",
        message: "Hello!",
        status: "pending",
        createdAt: notification.createdAt.toISOString(),
      });
    });

    it("leaves out the fields that have no value", async () => {
      const notification = Notification.create({
        channel: "sms",
        recipient: "+5511999999999",
        message: "Your code is 1234",
      });
      getNotification.execute.mockResolvedValue(notification);

      const res = await request(app).get(`/notifications/${notification.id}`);

      expect(Object.keys(res.body)).toEqual(["id", "channel", "recipient", "message", "status", "createdAt"]);
    });

    it("returns 404 when the use case throws NotificationNotFoundError", async () => {
      getNotification.execute.mockRejectedValue(new NotificationNotFoundError("unknown-id"));

      const res = await request(app).get("/notifications/unknown-id");

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: "Notification unknown-id not found" });
    });
  });

  describe("GET /notifications", () => {
    it("passes no filters when the query is empty", async () => {
      listNotifications.execute.mockResolvedValue([]);

      const res = await request(app).get("/notifications");

      expect(listNotifications.execute).toHaveBeenCalledWith({});
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it("passes channel and status filters to the use case", async () => {
      const notification = makeEmailNotification();
      listNotifications.execute.mockResolvedValue([notification]);

      const res = await request(app).get("/notifications?channel=email&status=pending");

      expect(listNotifications.execute).toHaveBeenCalledWith({ channel: "email", status: "pending" });
      expect(res.body).toEqual([
        {
          id: notification.id,
          channel: "email",
          recipient: "ana@example.com",
          subject: "Welcome",
          message: "Hello!",
          status: "pending",
          createdAt: notification.createdAt.toISOString(),
        },
      ]);
    });

    it("returns 400 for an invalid status filter", async () => {
      const res = await request(app).get("/notifications?status=lost");

      expect(res.status).toBe(400);
      expect(res.body.details.fieldErrors.status).toBeDefined();
      expect(listNotifications.execute).not.toHaveBeenCalled();
    });
  });
});
