import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as deliveryService from "./delivery.service";

export const deliveryRouter = Router();

deliveryRouter.get(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const profile = await deliveryService.getMyPartnerProfile(req.user.userId);
    res.json(profile);
  })
);

deliveryRouter.post(
  "/register",
  requireAuth,
  validateBody(deliveryService.registerPartnerSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const profile = await deliveryService.registerDeliveryPartner(
      req.user.userId,
      req.body,
      req.ip
    );
    res.status(201).json(profile);
  })
);

deliveryRouter.patch(
  "/availability",
  requireAuth,
  validateBody(deliveryService.availabilitySchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await deliveryService.setPartnerAvailability(
      req.user.userId,
      req.body.isAvailable
    );
    res.json(updated);
  })
);

deliveryRouter.get(
  "/available",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rows = await deliveryService.listAvailableAssignments(req.user.userId);
    res.json(rows);
  })
);

deliveryRouter.get(
  "/assignments/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rows = await deliveryService.listMyAssignments(req.user.userId);
    res.json(rows);
  })
);

deliveryRouter.post(
  "/assignments/:assignmentId/accept",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const accepted = await deliveryService.acceptAssignment(
      req.params.assignmentId,
      req.user.userId,
      req.ip
    );
    res.json(accepted);
  })
);

deliveryRouter.patch(
  "/assignments/:assignmentId/status",
  requireAuth,
  validateBody(deliveryService.updateAssignmentStatusSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await deliveryService.updateAssignmentProgress(
      req.params.assignmentId,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

deliveryRouter.get(
  "/issues/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const list = await deliveryService.listMyDeliveryIssues(req.user.userId);
    res.json(list);
  })
);

deliveryRouter.post(
  "/issues",
  requireAuth,
  validateBody(deliveryService.createDeliveryIssueSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const issue = await deliveryService.reportDeliveryIssue(req.user.userId, req.body);
    res.status(201).json(issue);
  })
);

deliveryRouter.get(
  "/admin/overview",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const overview = await deliveryService.getAdminDeliveryOverview();
    res.json(overview);
  })
);

deliveryRouter.patch(
  "/admin/partners/:partnerId/verify",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(deliveryService.verifyPartnerSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await deliveryService.verifyDeliveryPartner(
      req.params.partnerId,
      req.user.userId,
      req.body.status,
      req.ip
    );
    res.json(updated);
  })
);

