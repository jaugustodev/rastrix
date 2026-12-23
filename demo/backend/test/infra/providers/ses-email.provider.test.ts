import { SendEmailCommand, type SESv2Client } from "@aws-sdk/client-sesv2";
import { describe, expect, it, vi } from "vitest";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import type { Logger } from "../../../src/shared/logger.ts";
import { SesEmailProvider } from "../../../src/infra/providers/ses-email.provider.ts";

function makeProvider() {
  const send = vi.fn().mockResolvedValue({ MessageId: "ses-message-1" });
  const logger = { info: vi.fn<Logger["info"]>(), error: vi.fn<Logger["error"]>() };
  const provider = new SesEmailProvider({ send } as unknown as SESv2Client, "sender@example.com", logger);
  return { provider, send, logger };
}

function makeEmail(html?: string): Notification {
  return Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!", html });
}

function sesError(name: string): Error {
  return Object.assign(new Error(`${name} happened`), { name });
}

describe("SesEmailProvider", () => {
  it("is the provider of the email channel", () => {
    expect(makeProvider().provider.channel).toBe("email");
  });

  it("sends the html and the text version in UTF-8 from the sender to the recipient", async () => {
    const { provider, send } = makeProvider();

    await provider.send(makeEmail("<p>Hello!</p>"));

    const command = send.mock.calls[0]?.[0];
    expect(command).toBeInstanceOf(SendEmailCommand);
    expect(command.input).toEqual({
      FromEmailAddress: "sender@example.com",
      Destination: { ToAddresses: ["ana@example.com"] },
      Content: {
        Simple: {
          Subject: { Data: "Welcome", Charset: "UTF-8" },
          Body: {
            Text: { Data: "Hello!", Charset: "UTF-8" },
            Html: { Data: "<p>Hello!</p>", Charset: "UTF-8" },
          },
        },
      },
    });
  });

  it("sends only the text when the notification has no html", async () => {
    const { provider, send } = makeProvider();

    await provider.send(makeEmail());

    expect(send.mock.calls[0]?.[0].input.Content.Simple.Body).toEqual({ Text: { Data: "Hello!", Charset: "UTF-8" } });
  });

  it("sends an empty subject when the notification has none", async () => {
    const { provider, send } = makeProvider();
    const withoutSubject = Notification.restore({
      id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      channel: "email",
      recipient: "ana@example.com",
      subject: undefined,
      message: "Hello!",
      html: undefined,
      status: "pending",
      failureReason: undefined,
      createdAt: new Date("2026-01-01T10:00:00.000Z"),
      sentAt: undefined,
    });

    await provider.send(withoutSubject);

    expect(send.mock.calls[0]?.[0].input.Content.Simple.Subject).toEqual({ Data: "", Charset: "UTF-8" });
  });

  it("returns sent with the message id that SES gave, and logs it", async () => {
    const { provider, logger } = makeProvider();
    const email = makeEmail();

    await expect(provider.send(email)).resolves.toEqual({
      outcome: "sent",
      provider: "ses",
      providerMessageId: "ses-message-1",
    });
    expect(logger.info).toHaveBeenCalledWith(
      { notificationId: email.id, messageId: "ses-message-1" },
      "Email accepted by SES",
    );
  });

  it.each([
    ["MessageRejected", "rejected_by_provider"],
    ["BadRequestException", "invalid_request"],
    ["TooManyRequestsException", "throttled"],
    ["SendingPausedException", "account_problem"],
    ["AccountSuspendedException", "account_problem"],
    ["MailFromDomainNotVerifiedException", "account_problem"],
    ["NotFoundException", "account_problem"],
    ["LimitExceededException", "account_problem"],
    ["SomethingNewException", "unknown"],
  ])("turns the SES error %s into the outcome %s", async (errorName, outcome) => {
    const { provider, send } = makeProvider();
    send.mockRejectedValue(sesError(errorName));

    await expect(provider.send(makeEmail())).resolves.toEqual({
      outcome,
      provider: "ses",
      providerError: errorName,
      errorMessage: `${errorName} happened`,
    });
  });

  it("returns unknown when something that is not an Error is thrown", async () => {
    const { provider, send } = makeProvider();
    send.mockRejectedValue("socket hang up");

    await expect(provider.send(makeEmail())).resolves.toEqual({
      outcome: "unknown",
      provider: "ses",
      providerError: "UnknownError",
      errorMessage: "socket hang up",
    });
  });
});
