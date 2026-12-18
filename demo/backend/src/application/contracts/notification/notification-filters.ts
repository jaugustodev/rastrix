import type { Channel, NotificationStatus } from "../../../domain/notification/notification.entity.ts";

export interface NotificationFilters {
  channel?: Channel | undefined;
  status?: NotificationStatus | undefined;
}
