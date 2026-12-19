import type { Notification } from "@rastrix-demo/domain";

export interface GetNotification {
  execute(id: string): Promise<Notification>;
}