import type { Channel, Notification } from "@rastrix-demo/domain";

export interface NotificationProvider {
    readonly channel: Channel;
    send(notification: Notification) : Promise<void>;
}