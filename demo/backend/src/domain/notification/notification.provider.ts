import type { Channel, Notification } from "./notification.entity.ts";

export interface NotificationProvider {
    readonly channel: Channel;
    send(notification: Notification) : Promise<void>;
}