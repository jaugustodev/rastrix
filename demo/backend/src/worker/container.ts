import { SESv2Client } from "@aws-sdk/client-sesv2";
import { SQSClient } from "@aws-sdk/client-sqs";
import { metrics as otelMetrics } from "@opentelemetry/api";
import { CHANNELS } from "../domain/notification/notification.entity.ts";
import { createPool } from "../infra/postgres/pool.ts";
import { logger } from "../infra/observability/logger.ts";
import { OtelMetrics } from "../infra/observability/otel-metrics.ts";
import { PostgresNotificationRepository } from "../infra/postgres/repository/notification/notification.repository.ts";
import { PostgresNotificationSentLogRepository } from "../infra/postgres/repository/notification/notification-sent-log.repository.ts";
import { PostgresNotificationNotSentLogRepository } from "../infra/postgres/repository/notification/notification-not-sent-log.repository.ts";
import type { SendOutcomeStrategies } from "../application/contracts/notification/send-outcome-strategy.ts";
import { GiveUpStrategy } from "../application/notification/send-outcome/give-up.strategy.ts";
import { RetryStrategy } from "../application/notification/send-outcome/retry.strategy.ts";
import { SentStrategy } from "../application/notification/send-outcome/sent.strategy.ts";
import { ProcessNotificationUseCase } from "../application/notification/process-notification.use-case.ts";
import { ChannelProviderRegistry } from "../infra/providers/channel-provider.registry.ts";
import { SesEmailProvider } from "../infra/providers/ses-email.provider.ts";
import { SmsProvider } from "../infra/providers/sms.provider.ts";
import { SqsNotificationConsumer } from "../infra/sqs/sqs-notification.consumer.ts";
import type { Config } from "./config.ts";

export function createContainer(config: Config) {
  // Infra: the concrete implementations
  const pool = createPool(config.database, logger);
  const notificationRepository = new PostgresNotificationRepository(pool);
  const sentLogRepository = new PostgresNotificationSentLogRepository(pool);
  const notSentLogRepository = new PostgresNotificationNotSentLogRepository(pool);
  const providerRegistry = new ChannelProviderRegistry([
    new SesEmailProvider(new SESv2Client(), config.emailFrom, logger),
    new SmsProvider(logger),
  ]);
  const metrics = new OtelMetrics(otelMetrics.getMeter("rastrix-demo-worker"), notificationRepository);

  // Application: the use case receives the infra through their interfaces
  const giveUpAfterRetries = new GiveUpStrategy(notificationRepository, notSentLogRepository, "retries_exhausted");
  const strategies: SendOutcomeStrategies = {
    sent: new SentStrategy(notificationRepository, sentLogRepository),
    rejected_by_provider: new GiveUpStrategy(notificationRepository, notSentLogRepository, "rejected_by_provider"),
    invalid_request: new GiveUpStrategy(notificationRepository, notSentLogRepository, "invalid_request"),
    throttled: new RetryStrategy(notificationRepository, giveUpAfterRetries, 60, config.maxAttempts),
    account_problem: new RetryStrategy(notificationRepository, giveUpAfterRetries, 30, config.maxAttempts),
    unknown: new RetryStrategy(notificationRepository, giveUpAfterRetries, 30, config.maxAttempts),
  };

  const processNotification = new ProcessNotificationUseCase(
    notificationRepository,
    providerRegistry,
    strategies,
    metrics,
    logger,
  );

  // Worker: one consumer per channel receives the use case through its interface
  const sqsClient = new SQSClient();
  const consumers = CHANNELS.map(
    (channel) => new SqsNotificationConsumer(sqsClient, config.queues[channel], processNotification, logger),
  );

  return { consumers, pool };
}
