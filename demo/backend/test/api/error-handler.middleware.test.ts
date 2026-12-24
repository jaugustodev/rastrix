import { describe, it, expect, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { createErrorHandler } from "../../src/api/middlewares/error-handler.middleware.ts";
import {
  InvalidNotificationError,
  NotificationNotFoundError,
} from "../../src/domain/notification/notification.errors.ts";

function handle(err: Error) {
  const logger = { info: vi.fn(), error: vi.fn() };
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);

  const errorHandler = createErrorHandler(logger);
  errorHandler(err, {} as Request, res as unknown as Response, vi.fn() as NextFunction);

  return { res, logger };
}

describe("errorHandler", () => {
  it("returns 400 with the message for InvalidNotificationError", () => {
    const { res, logger } = handle(new InvalidNotificationError("Message is required"));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Message is required" });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("returns 404 with the message for NotificationNotFoundError", () => {
    const { res, logger } = handle(new NotificationNotFoundError("abc"));

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Notification abc not found" });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("returns 500 without leaking details and logs any other error", () => {
    const err = new Error("database password is wrong");

    const { res, logger } = handle(err);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
    expect(logger.error).toHaveBeenCalledWith({ err }, "Unhandled error");
  });

  it("returns the status and the message of a client error, such as a body that is too large, without logging it", () => {
    const err = Object.assign(new Error("request entity too large"), { status: 413 });

    const { res, logger } = handle(err);

    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith({ error: "request entity too large" });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("returns 400 for a body that is not valid JSON", () => {
    const err = Object.assign(new SyntaxError("Unexpected end of JSON input"), { status: 400 });

    const { res } = handle(err);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Unexpected end of JSON input" });
  });

  it("does not trust a server error status: it still returns 500 without details and logs it", () => {
    const err = Object.assign(new Error("upstream connection reset"), { status: 503 });

    const { res, logger } = handle(err);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
    expect(logger.error).toHaveBeenCalledWith({ err }, "Unhandled error");
  });

  it("treats a status that is not a number as an unknown error", () => {
    const err = Object.assign(new Error("odd error"), { status: "400" });

    const { res } = handle(err);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
