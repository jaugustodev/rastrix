import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { NotificationProvider, SendResult } from "../../../src/application/contracts/notification/notification-provider.ts";
import type { SendOutcomeStrategies } from "../../../src/application/contracts/notification/send-outcome-strategy.ts";
import { ProcessNotificationUseCase } from "../../../src/application/notification/process-notification.use-case.ts";
import { GiveUpStrategy } from "../../../src/application/notification/send-outcome/give-up.strategy.ts";
import { RetryStrategy } from "../../../src/application/notification/send-outcome/retry.strategy.ts";
import { SentStrategy } from "../../../src/application/notification/send-outcome/sent.strategy.ts";
import { Notification } from "../../../src/domain/notification/notification.entity.ts";
import { PostgresNotificationRepository } from "../../../src/infra/postgres/repository/notification/notification.repository.ts";
import { PostgresNotificationSentLogRepository } from "../../../src/infra/postgres/repository/notification/notification-sent-log.repository.ts";
import { PostgresNotificationNotSentLogRepository } from "../../../src/infra/postgres/repository/notification/notification-not-sent-log.repository.ts";
import { ChannelProviderRegistry } from "../../../src/infra/providers/channel-provider.registry.ts";
import { createTestDatabase } from "../postgres/test-database.ts";

const MAX_ATTEMPTS = 5;

describe("Processing a notification (real Postgres, fake provider)", () => {
  let pool: Pool;
  let repository: PostgresNotificationRepository;
  let send: Mock<NotificationProvider["send"]>;
  let useCase: ProcessNotificationUseCase;
  let email: Notification;

  beforeAll(async () => {
    pool = new Pool({ connectionString: await createTestDatabase("worker_flow") });
    repository = new PostgresNotificationRepository(pool);
    const sentLog = new PostgresNotificationSentLogRepository(pool);
    const notSentLog = new PostgresNotificationNotSentLogRepository(pool);
    send = vi.fn<NotificationProvider["send"]>();
    const giveUpAfterRetries = new GiveUpStrategy(repository, notSentLog, "retries_exhausted");
    const strategies: SendOutcomeStrategies = {
      sent: new SentStrategy(repository, sentLog),
      rejected_by_provider: new GiveUpStrategy(repository, notSentLog, "rejected_by_provider"),
      invalid_request: new GiveUpStrategy(repository, notSentLog, "invalid_request"),
      throttled: new RetryStrategy(repository, giveUpAfterRetries, 60, MAX_ATTEMPTS),
      account_problem: new RetryStrategy(repository, giveUpAfterRetries, 30, MAX_ATTEMPTS),
      unknown: new RetryStrategy(repository, giveUpAfterRetries, 30, MAX_ATTEMPTS),
    };
    const metrics = { notificationsProcessed: { add: vi.fn() }, notificationProviderDuration: { record: vi.fn() } };
    const logger = { info: vi.fn(), error: vi.fn() };
    useCase = new ProcessNotificationUseCase(
      repository,
      new ChannelProviderRegistry([{ channel: "email", send }]),
      strategies,
      metrics,
      logger,
    );
  });

  beforeEach(async () => {
    send.mockReset();
    await pool.query("TRUNCATE notifications CASCADE");
    email = Notification.create({ channel: "email", recipient: "ana@example.com", subject: "Welcome", message: "Hello!" });
    await repository.save(email);
  });

  afterAll(async () => {
    await pool.end();
  });

  async function sentLogRows() {
    const { rows } = await pool.query(
      "SELECT provider, provider_message_id, attempts FROM notification_send_log WHERE notification_id = $1",
      [email.id],
    );
    return rows;
  }

  async function notSentLogRows() {
    const { rows } = await pool.query(
      "SELECT error_type, provider_error, attempts FROM notification_not_send_log WHERE notification_id = $1",
      [email.id],
    );
    return rows;
  }

  it("marks an accepted email as sent and records the provider message id", async () => {
    send.mockResolvedValue({ outcome: "sent", provider: "ses", providerMessageId: "ses-message-1" });

    await expect(useCase.execute(email.id, 1)).resolves.toEqual({ retryAfterSeconds: undefined });

    expect((await repository.findById(email.id))?.status).toBe("sent");
    expect(await sentLogRows()).toEqual([{ provider: "ses", provider_message_id: "ses-message-1", attempts: 1 }]);
    expect(await notSentLogRows()).toEqual([]);
  });

  it("gives up at once on a rejected email and records why", async () => {
    send.mockResolvedValue({
      outcome: "rejected_by_provider",
      provider: "ses",
      providerError: "MessageRejected",
      errorMessage: "Email address is not verified.",
    });

    await expect(useCase.execute(email.id, 1)).resolves.toEqual({ retryAfterSeconds: undefined });

    const stored = await repository.findById(email.id);
    expect(stored?.status).toBe("failed");
    expect(stored?.failureReason).toBe("Email address is not verified.");
    expect(await notSentLogRows()).toEqual([{ error_type: "rejected_by_provider", provider_error: "MessageRejected", attempts: 1 }]);
  });

  it("asks to try again later when SES is throttling, and releases the claim so the next attempt can take it", async () => {
    const throttled: SendResult = { outcome: "throttled", provider: "ses", providerError: "TooManyRequestsException" };
    send.mockResolvedValue(throttled);

    await expect(useCase.execute(email.id, 1)).resolves.toEqual({ retryAfterSeconds: 60 });

    expect((await repository.findById(email.id))?.status).toBe("pending");
    expect(await repository.claim(email.id)).toBeDefined();
    expect(await notSentLogRows()).toEqual([]);
  });

  it("gives up as retries_exhausted when the last attempt also fails", async () => {
    send.mockResolvedValue({ outcome: "unknown", provider: "ses", providerError: "SomethingNewException" });

    await expect(useCase.execute(email.id, MAX_ATTEMPTS)).resolves.toEqual({ retryAfterSeconds: undefined });

    expect((await repository.findById(email.id))?.status).toBe("failed");
    expect(await notSentLogRows()).toEqual([
      { error_type: "retries_exhausted", provider_error: "SomethingNewException", attempts: MAX_ATTEMPTS },
    ]);
  });

  it("does nothing with a notification that was already sent, so a repeated message does not send twice", async () => {
    send.mockResolvedValue({ outcome: "sent", provider: "ses", providerMessageId: "ses-message-1" });
    await useCase.execute(email.id, 1);

    await useCase.execute(email.id, 2);

    expect(send).toHaveBeenCalledTimes(1);
    expect(await sentLogRows()).toHaveLength(1);
  });
});
