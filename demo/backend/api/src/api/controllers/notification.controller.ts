import type { Request, Response } from "express";
import { z } from "zod";
import type { Notification } from "../../domain/notification/notification.entity.ts";
import { toNotificationResponse } from "../mappers/notification.mapper.ts";
import { listNotificationsQuerySchema, sendNotificationSchema } from "../schemas/notification.schema.ts";
import type { SendNotification } from "../../application/contracts/notification/send-notification.ts";
import type { GetNotification } from "../../application/contracts/notification/get-notification.ts";
import type { ListNotifications } from "../../application/contracts/notification/list-notifications.ts";

export class NotificationController {
  constructor(
    private readonly sendNotification: SendNotification,
    private readonly getNotification: GetNotification,
    private readonly listNotifications: ListNotifications,
  ) {}

  send = async (req: Request, res: Response): Promise<void> => {
    const result = sendNotificationSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const notification: Notification = await this.sendNotification.execute(result.data);
    res.status(notification.status === "sent" ? 201 : 502).json(toNotificationResponse(notification));
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const notification: Notification = await this.getNotification.execute(req.params.id);
    res.json(toNotificationResponse(notification));
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const result = listNotificationsQuerySchema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const notifications: Notification[] = await this.listNotifications.execute(result.data);
    res.json(notifications.map(toNotificationResponse));
  };
}
