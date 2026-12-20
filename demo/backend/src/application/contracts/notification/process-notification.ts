export interface ProcessNotification {
  execute(notificationId: string): Promise<void>;
}
