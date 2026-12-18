import type { Channel, Notification, NotificationStatus } from "./notification.entity.ts";

export interface NotificationFilters {
    channel?: Channel | undefined;
    status?: NotificationStatus | undefined;
}

export interface NotificationRepository {
    save(notification: Notification) : Promise<void>;
    findById(id: string) : Promise<Notification | undefined>;
    findAll(filters: NotificationFilters) : Promise<Notification[]>;
    count() : Promise<number>;
}