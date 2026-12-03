import { Notification, type CreateNotificationInput } from "../../domain/notification/notification.entity.ts";
import type { NotificationProviderRegistry } from "../../domain/notification/notification-provider.registry.ts";
import type { NotificationRepository } from "../../domain/notification/notification.repository.ts";

export class SendNotificationUseCase {
  constructor(
    private readonly repository: NotificationRepository,
    private readonly providers: NotificationProviderRegistry,
  ) {}

  async execute(input: CreateNotificationInput): Promise<Notification> {
    const notification = Notification.create(input);
    const provider = this.providers.get(notification.channel);

    try {
      await provider.send(notification);
      notification.markAsSent();
    } catch (error) {
      notification.markAsFailed(error instanceof Error ? error.message : "Unknown provider error");
    }

    await this.repository.save(notification);
    return notification;
  }
}
