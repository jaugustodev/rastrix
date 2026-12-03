import type { Channel } from "./notification.entity.ts";
import type { NotificationProvider } from "./notification.provider.ts";

export interface NotificationProviderRegistry {
  get(channel: Channel): NotificationProvider;
}
