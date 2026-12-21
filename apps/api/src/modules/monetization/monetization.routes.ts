import { Router } from "express";
import { Role, SubscriptionStatus } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as monetizationService from "./monetization.service";

export const monetizationRouter = Router();

monetizationRouter.get(
  "/plans",
  asyncHandler(async (_req, res) => {
    res.json(monetizationService.getMonetizationCatalog());
  })
);

monetizationRouter.post(
  "/subscribe",
  requireAuth,
  validateBody(monetizationService.requestSubscriptionSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const record = await monetizationService.requestMerchantSubscription(
      req.body,
      req.user.userId,
      req.user.roles,
      req.ip
    );
    res.status(201).json(record);
  })
);

monetizationRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rows = await monetizationService.listMySubscriptions(req.user.userId);
    res.json(rows);
  })
);

monetizationRouter.get(
  "/admin/subscriptions",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.status === "string" ? req.query.status : undefined;
    const status =
      raw && ["REQUESTED", "PENDING_PAYMENT", "ACTIVE", "CANCELLED", "EXPIRED"].includes(raw)
        ? (raw as SubscriptionStatus)
        : undefined;
    const rows = await monetizationService.listAdminSubscriptions(status);
    res.json(rows);
  })
);

monetizationRouter.patch(
  "/admin/subscriptions/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(monetizationService.adminUpdateSubscriptionSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await monetizationService.adminUpdateSubscription(
      req.params.id,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);
