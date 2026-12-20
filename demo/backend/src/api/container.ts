import { SQSClient } from "@aws-sdk/client-sqs";
import type { Express } from "express";
import type { Pool } from "pg";
import { createApp } from "./app.ts";
import { NotificationController } from "./controllers/notification.controller.ts";
import { createRouter } from "./routes.ts";
import type { NotificationQueue } from "../application/contracts/notification/notification-queue.ts";
import { GetNotificationUseCase } from "../application/notification/get-notification.use-case.ts";
import { ListNotificationsUseCase } from "../application/notification/list-notifications.use-case.ts";
import { SendNotificationUseCase } from "../application/notification/send-notification.use-case.ts";
import { createPool } from "../infra/postgres/pool.ts";
import { logger } from "../infra/observability/logger.ts";
import { PostgresNotificationRepository } from "../infra/postgres/repository/notification/notification.repository.ts";
import { SqsNotificationQueue } from "../infra/sqs/sqs-notification.queue.ts";
import { config as defaultConfig } from "./config.ts";
import type { Config } from "./config.ts";

export interface Container {
  app: Express;
  pool: Pool;
}

export function createContainer(
  config: Config = defaultConfig,
  notificationQueue: NotificationQueue = new SqsNotificationQueue(new SQSClient(), config.queues),
): Container {
  // Infra: the concrete implementations
  const pool = createPool(config.database, logger);
  const notificationRepository = new PostgresNotificationRepository(pool);

  // Application: use cases receive the infra through their interfaces
  const sendNotification = new SendNotificationUseCase(notificationRepository, notificationQueue, logger);
  const getNotification = new GetNotificationUseCase(notificationRepository);
  const listNotifications = new ListNotificationsUseCase(notificationRepository);

  // API: controllers receive the use cases through their interfaces
  const notificationController = new NotificationController(
    sendNotification,
    getNotification,
    listNotifications,
  );

  const app = createApp(createRouter(notificationController), logger);

  return { app, pool };
}
