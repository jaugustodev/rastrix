export interface ProcessResult {
  retryAfterSeconds: number | undefined;
}

export interface ProcessNotification {
  execute(notificationId: string, attempt: number): Promise<ProcessResult>;
}
