import type { Request, Response } from "express";
import { z } from "zod";
import type {
  GetNotification,
  ListNotifications,
  SendNotification,
} from "../../application/notification/notification.use-cases.ts";
import { listNotificationsQuerySchema, sendNotificationSchema } from "../schemas/notification.schema.ts";

export interface NotificationHandlers {
  send: (req: Request, res: Response) => Promise<void>;
  getById: (req: Request<{ id: string }>, res: Response) => Promise<void>;
  list: (req: Request, res: Response) => Promise<void>;
}

export class NotificationController implements NotificationHandlers {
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

    const notification = await this.sendNotification.execute(result.data);
    res.status(notification.status === "sent" ? 201 : 502).json(notification);
  };

  getById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
    const notification = await this.getNotification.execute(req.params.id);
    res.json(notification);
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const result = listNotificationsQuerySchema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({ error: "Invalid request", details: z.flattenError(result.error) });
      return;
    }

    const notifications = await this.listNotifications.execute(result.data);
    res.json(notifications);
  };
}
