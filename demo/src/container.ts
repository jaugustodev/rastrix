import { metrics as otelMetrics, trace } from "@opentelemetry/api";
import type { Express } from "express";
import { createApp } from "./api/app.ts";
import { NotificationController } from "./api/controllers/notification.controller.ts";
import { createRouter } from "./api/routes.ts";
import { GetNotificationUseCase } from "./application/notification/get-notification.use-case.ts";
import { ListNotificationsUseCase } from "./application/notification/list-notifications.use-case.ts";
import { SendNotificationUseCase } from "./application/notification/send-notification.use-case.ts";
import { logger } from "./infra/observability/logger.ts";
import { OtelMetrics } from "./infra/observability/otel-metrics.ts";
import { InMemoryNotificationRepository } from "./infra/persistence/in-memory-notification.repository.ts";
import { ChannelProviderRegistry } from "./infra/providers/channel-provider.registry.ts";
import { EmailProvider } from "./infra/providers/email.provider.ts";
import { FaultInjectionProvider } from "./infra/providers/fault-injection.provider.ts";
import { PushProvider } from "./infra/providers/push.provider.ts";
import { SmsProvider } from "./infra/providers/sms.provider.ts";
import { TracingProvider } from "./infra/providers/tracing.provider.ts";
import type { NotificationProvider } from "./domain/notification/notification.provider.ts";
import { config } from "./shared/config.ts";

export interface Container {
  app: Express;
}

export function createContainer(): Container {
  // Infra: the concrete implementations
  const notificationRepository = new InMemoryNotificationRepository();
  const tracer = trace.getTracer("rastrix-demo");

  // Decorators: tracing (outside) -> fault injection -> real provider (inside)
  const decorate = (provider: NotificationProvider): NotificationProvider =>
    new TracingProvider(new FaultInjectionProvider(provider, config.faults[provider.channel]), tracer);

  const providerRegistry = new ChannelProviderRegistry([
    decorate(new EmailProvider(logger)),
    decorate(new SmsProvider(logger)),
    decorate(new PushProvider(logger)),
  ]);

  const metrics = new OtelMetrics(otelMetrics.getMeter("rastrix-demo"), notificationRepository);

  // Application: use cases receive the infra through their interfaces
  const sendNotification = new SendNotificationUseCase(
    notificationRepository,
    providerRegistry,
    metrics,
    logger,
  );
  const getNotification = new GetNotificationUseCase(notificationRepository);
  const listNotifications = new ListNotificationsUseCase(notificationRepository);

  // API: controllers receive the use cases through their interfaces
  const notificationController = new NotificationController(
    sendNotification,
    getNotification,
    listNotifications,
  );

  const app = createApp(createRouter(notificationController), logger);

  return { app };
}
