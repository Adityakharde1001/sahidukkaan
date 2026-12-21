import { Router } from "express";
import { ClaimStatus, ReportStatus, Role } from "@sahidukkaan/database";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth";
import { buildPublicSubmissionRateLimiter } from "../../middleware/rateLimit";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as engagementService from "./engagement.service";

const reportSubmissionLimiter = buildPublicSubmissionRateLimiter({
  max: 20,
  message: "Too many report submissions from this IP. Please try again later.",
});

export const enquiriesRouter = Router();
enquiriesRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const list = await engagementService.listMyEnquiries(req.user.userId);
    res.json(list);
  })
);

export const reportsRouter = Router();
reportsRouter.post(
  "/",
  reportSubmissionLimiter,
  optionalAuth,
  validateBody(engagementService.createReportSchema),
  asyncHandler(async (req, res) => {
    const report = await engagementService.createReport(req.body, req.user?.userId, req.ip);
    res.status(201).json(report);
  })
);

reportsRouter.get(
  "/admin",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const raw = req.query.status as string | undefined;
    const status =
      raw === "OPEN" || raw === "REVIEWED" || raw === "RESOLVED" || raw === "DISMISSED"
        ? (raw as ReportStatus)
        : undefined;
    const reports = await engagementService.listAdminReports(status);
    res.json(reports);
  })
);

reportsRouter.patch(
  "/admin/:reportId",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(engagementService.resolveReportSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await engagementService.resolveAdminReport(
      req.params.reportId,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

export const adminClaimsRouter = Router();
adminClaimsRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const raw = req.query.status as string | undefined;
    const status =
      raw === "PENDING" || raw === "APPROVED" || raw === "REJECTED"
        ? (raw as ClaimStatus)
        : undefined;
    const claims = await engagementService.listAdminClaims(status);
    res.json(claims);
  })
);

adminClaimsRouter.patch(
  "/:claimId",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(engagementService.reviewClaimSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await engagementService.reviewClaimRequest(
      req.params.claimId,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

