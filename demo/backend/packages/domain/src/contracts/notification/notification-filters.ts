import type { Channel, NotificationStatus } from "../../notification/notification.entity.ts";

export interface NotificationFilters {
  channel?: Channel | undefined;
  status?: NotificationStatus | undefined;
}
