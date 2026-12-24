import type { Channel, Notification, NotificationStatus } from "../../../domain/notification/notification.entity.ts";

export interface NotificationFilters {
  channel?: Channel | undefined;
  status?: NotificationStatus | undefined;
}

export interface NotificationRepository {
    save(notification: Notification) : Promise<void>;
    findById(id: string) : Promise<Notification | undefined>;
    claim(id: string) : Promise<Notification | undefined>;
    release(id: string) : Promise<void>;
    findAll(filters: NotificationFilters) : Promise<Notification[]>;
    count() : Promise<number>;
}
