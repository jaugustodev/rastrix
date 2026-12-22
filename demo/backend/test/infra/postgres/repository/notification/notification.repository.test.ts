import type { Pool } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Notification } from "../../../../../src/domain/notification/notification.entity.ts";
import { NotificationRepositoryError } from "../../../../../src/domain/notification/notification.errors.ts";
import { PostgresNotificationRepository } from "../../../../../src/infra/postgres/repository/notification/notification.repository.ts";

describe("PostgresNotificationRepository", () => {
  const query = vi.fn();
  const fakePool = { query } as unknown as Pool;
  let repository: PostgresNotificationRepository;

  beforeEach(() => {
    vi.resetAllMocks();
    query.mockResolvedValue({ rows: [] });
    repository = new PostgresNotificationRepository(fakePool);
  });

  describe("save", () => {
    it("sends every field in column order, with null for the empty ones", async () => {
      const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Your code is 1234" });

      await repository.save(sms);

      expect(query).toHaveBeenCalledWith("CALL save_notification($1, $2, $3, $4, $5, $6, $7, $8, $9)", [
        sms.id,
        "sms",
        "+5511999999999",
        null,
        "Your code is 1234",
        "pending",
        null,
        sms.createdAt,
        null,
      ]);
    });

    it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
      const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      query.mockRejectedValue(failure);
      const sms = Notification.create({ channel: "sms", recipient: "+5511999999999", message: "Hi" });

      await expect(repository.save(sms)).rejects.toThrow(
        new NotificationRepositoryError(`Saving notification ${sms.id} failed`, { cause: failure }),
      );
    });
  });

  describe("findById", () => {
    it("returns undefined when no row has the id", async () => {
      expect(await repository.findById("unknown-id")).toBeUndefined();
      expect(query).toHaveBeenCalledWith("SELECT * FROM find_notification_by_id($1)", ["unknown-id"]);
    });
  });

  describe("claim", () => {
    it("calls claim_notification and returns undefined when no row was claimed", async () => {
      expect(await repository.claim("some-id")).toBeUndefined();
      expect(query).toHaveBeenCalledWith("SELECT * FROM claim_notification($1)", ["some-id"]);
    });

    it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
      const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      query.mockRejectedValue(failure);

      await expect(repository.claim("some-id")).rejects.toThrow(
        new NotificationRepositoryError("Claiming notification some-id failed", { cause: failure }),
      );
    });
  });

  describe("release", () => {
    it("calls release_notification with the id", async () => {
      await repository.release("some-id");

      expect(query).toHaveBeenCalledWith("CALL release_notification($1)", ["some-id"]);
    });

    it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
      const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      query.mockRejectedValue(failure);

      await expect(repository.release("some-id")).rejects.toThrow(
        new NotificationRepositoryError("Releasing notification some-id failed", { cause: failure }),
      );
    });
  });

  describe("findAll", () => {
    it("sends null for each filter that was not given", async () => {
      await repository.findAll({ status: "failed" });

      expect(query).toHaveBeenCalledWith("SELECT * FROM list_notifications($1, $2)", [null, "failed"]);
    });

    it("turns a database failure into NotificationRepositoryError, keeping the cause", async () => {
      const failure = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      query.mockRejectedValue(failure);

      await expect(repository.findAll({})).rejects.toThrow(
        new NotificationRepositoryError("Listing notifications failed", { cause: failure }),
      );
    });
  });

  describe("count", () => {
    it("returns the total the database counted", async () => {
      query.mockResolvedValue({ rows: [{ total: 3 }] });

      expect(await repository.count()).toBe(3);
      expect(query).toHaveBeenCalledWith("SELECT total FROM notification_count", []);
    });
  });
});
