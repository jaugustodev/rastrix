import { SendEmailCommand, type Body, type SESv2Client } from "@aws-sdk/client-sesv2";
import type { Channel, Notification } from "../../domain/notification/notification.entity.ts";
import type {
  NotificationProvider,
  SendOutcome,
  SendResult,
} from "../../application/contracts/notification/notification-provider.ts";
import type { Logger } from "../../shared/logger.ts";

const OUTCOME_BY_ERROR: Record<string, SendOutcome> = {
  MessageRejected: "rejected_by_provider",
  BadRequestException: "invalid_request",
  TooManyRequestsException: "throttled",
  SendingPausedException: "account_problem",
  AccountSuspendedException: "account_problem",
  MailFromDomainNotVerifiedException: "account_problem",
  NotFoundException: "account_problem",
  LimitExceededException: "account_problem",
};

export class SesEmailProvider implements NotificationProvider {
  readonly channel: Channel = "email";

  constructor(
    private readonly client: SESv2Client,
    private readonly fromAddress: string,
    private readonly logger: Logger,
  ) {}

  async send(notification: Notification): Promise<SendResult> {
    const body: Body = { Text: { Data: notification.message, Charset: "UTF-8" } };
    if (notification.html !== undefined) {
      body.Html = { Data: notification.html, Charset: "UTF-8" };
    }

    try {
      const response = await this.client.send(
        new SendEmailCommand({
          FromEmailAddress: this.fromAddress,
          Destination: { ToAddresses: [notification.recipient] },
          Content: {
            Simple: {
              Subject: { Data: notification.subject ?? "", Charset: "UTF-8" },
              Body: body,
            },
          },
        }),
      );

      this.logger.info({ notificationId: notification.id, messageId: response.MessageId }, "Email accepted by SES");
      return { outcome: "sent", provider: "ses", providerMessageId: response.MessageId };
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      return {
        outcome: OUTCOME_BY_ERROR[name] ?? "unknown",
        provider: "ses",
        providerError: name,
        errorMessage: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
