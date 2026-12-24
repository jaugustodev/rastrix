import { randomUUID } from "node:crypto";
import type { CreateNotificationInput, RestoreNotificationInput } from "../contracts/notification/notification.ts";
import { InvalidNotificationError, InvalidNotificationStateError } from "./notification.errors.ts";

export const CHANNELS = ["email", "sms"] as const;
export const NOTIFICATION_STATUSES = ["pending", "sent", "failed"] as const;

export type Channel = (typeof CHANNELS)[number];
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export class Notification {
  readonly id: string;
  readonly channel: Channel;
  readonly recipient: string;
  readonly subject: string | undefined;
  readonly message: string;
  readonly html: string | undefined;
  readonly createdAt: Date;

  #status: NotificationStatus;
  #sentAt: Date | undefined;
  #failureReason: string | undefined;

  private constructor(input: RestoreNotificationInput) {
    this.id = input.id;
    this.channel = input.channel;
    this.recipient = input.recipient;
    this.subject = input.subject;
    this.message = input.message;
    this.html = input.html;
    this.createdAt = input.createdAt;
    this.#status = input.status;
    this.#sentAt = input.sentAt;
    this.#failureReason = input.failureReason;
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
    if (input.html !== undefined && input.channel !== "email") {
      throw new InvalidNotificationError("Only email notifications can have html");
    }
    if (input.html !== undefined && input.html.trim() === "") {
      throw new InvalidNotificationError("Html must not be empty");
    }

    return new Notification({
      id: randomUUID(),
      channel: input.channel,
      recipient: input.recipient,
      subject: input.subject,
      message: input.message,
      html: input.html,
      status: "pending",
      failureReason: undefined,
      createdAt: new Date(),
      sentAt: undefined,
    });
  }

  static restore(input: RestoreNotificationInput): Notification {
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

  #ensurePending(): void {
    if (this.#status !== "pending") {
      throw new InvalidNotificationStateError(this.id, this.#status);
    }
  }
}
