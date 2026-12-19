
import { Notification } from "../../domain/notification/notification.entity.ts";
import type { NotificationFilters } from "../../application/contracts/notification/notification-filters.ts";
import type { NotificationRepository } from "../../application/contracts/notification/notification-repository.ts";

export class InMemoryNotificationRepository implements NotificationRepository {
  readonly #items = new Map<string, Notification>();
  readonly #maxSize: number;

  constructor(maxSize = 10_000) {
    this.#maxSize = maxSize;
  }

  async save(notification: Notification): Promise<void> {
    const isNew = !this.#items.has(notification.id);

    if (isNew && this.#items.size >= this.#maxSize) {
      this.#removeOldest();
    }

    this.#items.set(notification.id, notification);
  }

  async findById(id: string): Promise<Notification | undefined> {
    return this.#items.get(id);
  }

  async findAll(filters: NotificationFilters): Promise<Notification[]> {
    return [...this.#items.values()].filter(
      (notification) =>
        (filters.channel === undefined || notification.channel === filters.channel) &&
        (filters.status === undefined || notification.status === filters.status),
    );
  }

  async count(): Promise<number> {
    return this.#items.size;
  }

  #removeOldest(): void {
    const oldestId = this.#items.keys().next().value;
    if (oldestId !== undefined) {
      this.#items.delete(oldestId);
    }
  }
}