import { randomUUID } from "node:crypto";
import { InvalidNotificationError, InvalidNotificationStateError } from "./notification.errors.ts";

export const CHANNELS = ["email", "sms", "push"] as const;
export const NOTIFICATION_STATUSES = ["pending", "sent", "failed"] as const;

export type Channel = (typeof CHANNELS)[number];
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export interface CreateNotificationInput {
  channel: Channel;
  recipient: string;
  subject?: string | undefined;
  message: string;
}

export class Notification {
  readonly id: string;
  readonly channel: Channel;
  readonly recipient: string;
  readonly subject: string | undefined;
  readonly message: string;
  readonly createdAt: Date;

  #status: NotificationStatus;
  #sentAt: Date | undefined;
  #failureReason: string | undefined;

  private constructor(input: CreateNotificationInput) {
    this.id = randomUUID();
    this.channel = input.channel;
    this.recipient = input.recipient;
    this.subject = input.subject;
    this.message = input.message;
    this.createdAt = new Date();
    this.#status = "pending";
    this.#sentAt = undefined;
    this.#failureReason = undefined;
  }

  static create(input: CreateNotificationInput): Notification {
    if (input.recipient.trim() === "") {
      throw new InvalidNotificationError("Recipient is required");
    }
    if (input.message.trim() === "") {
      throw new InvalidNotificationError("Message is required");
    }
    if (input.channel === "email" && (input.subject === undefined || input.subject.trim() === "")) {
      throw new InvalidNotificationError("Email notifications require a subject");
    }

    return new Notification(input);
  }

  get status(): NotificationStatus {
    return this.#status;
  }

  get sentAt(): Date | undefined {
    return this.#sentAt;
  }

  get failureReason(): string | undefined {
    return this.#failureReason;
  }

  markAsSent(): void {
    this.#ensurePending();
    this.#status = "sent";
    this.#sentAt = new Date();
  }

  markAsFailed(reason: string): void {
    this.#ensurePending();
    this.#status = "failed";
    this.#failureReason = reason;
  }

  toJSON() {
    return {
      id: this.id,
      channel: this.channel,
      recipient: this.recipient,
      subject: this.subject,
      message: this.message,
      status: this.#status,
      failureReason: this.#failureReason,
      createdAt: this.createdAt,
      sentAt: this.#sentAt,
    };
  }

  #ensurePending(): void {
    if (this.#status !== "pending") {
      throw new InvalidNotificationStateError(this.id, this.#status);
    }
  }
}