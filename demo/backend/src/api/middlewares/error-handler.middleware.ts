import type { ErrorRequestHandler } from "express";
import type { Logger } from "../../shared/logger.ts";
import {
    InvalidNotificationError,
    NotificationNotFoundError,
} from "../../domain/notification/notification.errors.ts";

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
    return (err, _req, res, _next) => {
        if (err instanceof InvalidNotificationError) {
            res.status(400).json({ error: err.message });
            return;
        }

        if (err instanceof NotificationNotFoundError) {
            res.status(404).json({ error: err.message });
            return;
        }

        if (isClientError(err)) {
            res.status(err.status).json({ error: err.message });
            return;
        }

        logger.error({ err }, "Unhandled error");
        res.status(500).json({ error: "Internal server error" });
    };
}

function isClientError(err: unknown): err is Error & { status: number } {
    return err instanceof Error && "status" in err && typeof err.status === "number" && err.status >= 400 && err.status < 500;
}
