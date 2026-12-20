import { loadEnvFile } from "node:process";
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { CHANNELS, Notification } from "../../src/domain/notification/notification.entity.ts";
import { PostgresNotificationRepository } from "../../src/infra/postgres/repository/notification/notification.repository.ts";
import { createTestDatabase } from "../integration/postgres/test-database.ts";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createContainer, type Container } from "../../src/worker/container.ts";

loadEnvFile(new URL("../../.env.worker", import.meta.url));

const smsQueueUrl = process.env.SMS_QUEUE_URL ?? "";

describe("Worker with the real SQS queue (runs only on your computer)", () => {
  let container: Container;
  let pool: Pool;
  let repository: PostgresNotificationRepository;

  beforeAll(async () => {
    const url = await createTestDatabase("worker_aws");
    container = createContainer({
      database: { url },
      queues: { email: process.env.EMAIL_QUEUE_URL ?? "", sms: smsQueueUrl },
    });
    pool = container.pool;
    repository = new PostgresNotificationRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("reads the id from the queue, sends the notification and saves it as sent", async () => {
    const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });
    await repository.save(sms);
    await new SQSClient().send(new SendMessageCommand({ QueueUrl: smsQueueUrl, MessageBody: sms.id }));

    const smsConsumer = container.consumers[CHANNELS.indexOf("sms")];
    for (let attempt = 0; attempt < 3 && (await repository.findById(sms.id))?.status === "pending"; attempt++) {
      await smsConsumer?.poll();
    }

    expect((await repository.findById(sms.id))?.status).toBe("sent");
  }, 90_000);
});
