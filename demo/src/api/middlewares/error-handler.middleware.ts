import type { ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import {
    InvalidNotificationError,
    NotificationNotFoundError,
} from "../../domain/notification/notification.errors.ts";

export type ErrorLogger = Pick<Logger, "error">;

export function createErrorHandler(logger: ErrorLogger): ErrorRequestHandler {
    return (err, _req, res, _next) => {
        if (err instanceof InvalidNotificationError) {
            res.status(400).json({ error: err.message });
            return;
        }

        if (err instanceof NotificationNotFoundError) {
            res.status(404).json({ error: err.message });
            return;
        }

        logger.error({ err }, "Unhandled error");
        res.status(500).json({ error: "Internal server error" });
    };
}
