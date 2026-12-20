import { SQSClient } from "@aws-sdk/client-sqs";
import { metrics as otelMetrics } from "@opentelemetry/api";
import { CHANNELS } from "../domain/notification/notification.entity.ts";
import { createPool } from "../infra/postgres/pool.ts";
import { logger } from "../infra/observability/logger.ts";
import { OtelMetrics } from "../infra/observability/otel-metrics.ts";
import { PostgresNotificationRepository } from "../infra/postgres/repository/notification/notification.repository.ts";
import type { Pool } from "pg";
import { ProcessNotificationUseCase } from "../application/notification/process-notification.use-case.ts";
import { ChannelProviderRegistry } from "../infra/providers/channel-provider.registry.ts";
import { EmailProvider } from "../infra/providers/email.provider.ts";
import { SmsProvider } from "../infra/providers/sms.provider.ts";
import { SqsNotificationConsumer } from "../infra/sqs/sqs-notification.consumer.ts";
import { config as defaultConfig } from "./config.ts";
import type { Config } from "./config.ts";

export interface Container {
  consumers: SqsNotificationConsumer[];
  pool: Pool;
}

export function createContainer(config: Config = defaultConfig): Container {
  const pool = createPool(config.database, logger);
  const notificationRepository = new PostgresNotificationRepository(pool);
  const providerRegistry = new ChannelProviderRegistry([new EmailProvider(logger), new SmsProvider(logger)]);
  const metrics = new OtelMetrics(otelMetrics.getMeter("rastrix-demo-worker"), notificationRepository);

  const processNotification = new ProcessNotificationUseCase(
    notificationRepository,
    providerRegistry,
    metrics,
    logger,
  );

  const sqsClient = new SQSClient();
  const consumers = CHANNELS.map(
    (channel) => new SqsNotificationConsumer(sqsClient, config.queues[channel], processNotification, logger),
  );

  return { consumers, pool };
}
