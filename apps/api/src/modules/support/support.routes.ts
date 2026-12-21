import { Router } from "express";
import { Role, SupportTicketStatus } from "@sahidukkaan/database";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth";
import { buildPublicSubmissionRateLimiter } from "../../middleware/rateLimit";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as supportService from "./support.service";

export const supportRouter = Router();

const supportSubmissionLimiter = buildPublicSubmissionRateLimiter({
  max: 15,
  message: "Too many support requests sent from this network. Please wait a few minutes before retrying.",
});

supportRouter.post(
  "/tickets",
  supportSubmissionLimiter,
  optionalAuth,
  validateBody(supportService.createSupportTicketSchema),
  asyncHandler(async (req, res) => {
    const ticket = await supportService.createSupportTicket(req.body, req.user?.userId, req.ip);
    res.status(201).json(ticket);
  })
);

supportRouter.get(
  "/tickets/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const list = await supportService.listMySupportTickets(req.user.userId);
    res.json(list);
  })
);

supportRouter.get(
  "/admin/tickets",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;
    const status =
      rawStatus && ["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"].includes(rawStatus)
        ? (rawStatus as SupportTicketStatus)
        : undefined;
    const rows = await supportService.listAdminSupportTickets(status);
    res.json(rows);
  })
);

supportRouter.patch(
  "/admin/tickets/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(supportService.updateSupportTicketSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await supportService.updateAdminSupportTicket(
      req.params.id,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);
