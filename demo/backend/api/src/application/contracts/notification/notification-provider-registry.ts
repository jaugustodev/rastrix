import type { Channel } from "../../../domain/notification/notification.entity.ts";
import type { NotificationProvider } from "./notification-provider.ts";

export interface NotificationProviderRegistry {
  get(channel: Channel): NotificationProvider;
}
