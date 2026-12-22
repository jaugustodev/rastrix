import type { Notification } from "../../../domain/notification/notification.entity.ts";
import type { NotificationFilters } from "./notification-filters.ts";

export interface NotificationRepository {
    save(notification: Notification) : Promise<void>;
    findById(id: string) : Promise<Notification | undefined>;
    claim(id: string) : Promise<Notification | undefined>;
    release(id: string) : Promise<void>;
    findAll(filters: NotificationFilters) : Promise<Notification[]>;
    count() : Promise<number>;
}
