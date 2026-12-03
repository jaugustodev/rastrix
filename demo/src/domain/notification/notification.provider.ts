import type { Channel } from "./notification.entity.ts";

export interface NotificationProvider {
    readonly channel: Channel;
    send(notification: Notification) : Promise<void>;
}