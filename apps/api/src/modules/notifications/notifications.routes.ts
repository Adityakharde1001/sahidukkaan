import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as notificationsService from "./notifications.service";

export const notificationsRouter = Router();

notificationsRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const data = await notificationsService.listMyNotifications(req.user.userId);
    res.json(data);
  })
);

notificationsRouter.patch(
  "/read-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const result = await notificationsService.markAllNotificationsRead(req.user.userId);
    res.json(result);
  })
);

notificationsRouter.patch(
  "/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await notificationsService.markNotificationRead(
      req.params.id,
      req.user.userId
    );
    res.json(updated);
  })
);

