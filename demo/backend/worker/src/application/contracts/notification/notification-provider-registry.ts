import type { Channel } from "@rastrix-demo/domain";
import type { NotificationProvider } from "./notification-provider.ts";

export interface NotificationProviderRegistry {
  get(channel: Channel): NotificationProvider;
}
