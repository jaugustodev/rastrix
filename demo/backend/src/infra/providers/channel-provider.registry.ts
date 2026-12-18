import type { Channel } from "../../domain/notification/notification.entity.ts";
import { ProviderNotFoundError } from "../../domain/notification/notification.errors.ts";
import type { NotificationProviderRegistry } from "../../application/contracts/notification/notification-provider-registry.ts";
import type { NotificationProvider } from "../../application/contracts/notification/notification-provider.ts";

export class ChannelProviderRegistry implements NotificationProviderRegistry {
  readonly #providers = new Map<Channel, NotificationProvider>();

  constructor(providers: NotificationProvider[]) {
    for (const provider of providers) {
      if (this.#providers.has(provider.channel)) {
        throw new Error(`Duplicate provider for channel "${provider.channel}"`);
      }
      this.#providers.set(provider.channel, provider);
    }
  }

  get(channel: Channel): NotificationProvider {
    const provider = this.#providers.get(channel);
    if (provider === undefined) {
      throw new ProviderNotFoundError(channel);
    }
    return provider;
  }
}
