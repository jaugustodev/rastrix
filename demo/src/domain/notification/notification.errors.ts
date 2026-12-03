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