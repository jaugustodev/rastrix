export class InvalidNotificationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidNotificationError";
    }
}

export class InvalidNotificationStateError extends Error {
    constructor(notificationId: string, currentStatus: string) {
        super(`Notification ${notificationId} is already ${currentStatus}`);
        this.name = "InvalidNotificationStateError";
    }
}

export class ProviderNotFoundError extends Error {
    constructor(channel: string) {
        super(`No provider registered for channel "${channel}"`);
        this.name = "ProviderNotFoundError";
    }
}

export class NotificationRepositoryError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "NotificationRepositoryError";
    }
}

export class NotificationNotFoundError extends Error {
    constructor(notificationId: string) {
        super(`Notification ${notificationId} not found`);
        this.name = "NotificationNotFoundError";
    }
}
