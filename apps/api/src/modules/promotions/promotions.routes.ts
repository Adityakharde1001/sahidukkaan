import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as promotionsService from "./promotions.service";

export const offersRouter = Router();

offersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const offers = await promotionsService.listPublicOffers({
      locality: typeof req.query.locality === "string" ? req.query.locality : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
    });
    res.json(offers);
  })
);

offersRouter.get(
  "/my-claims",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const claims = await promotionsService.listMyClaims(req.user.userId);
    res.json(claims);
  })
);

offersRouter.post(
  "/:campaignId/claim",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const claim = await promotionsService.claimOffer(req.params.campaignId, req.user.userId, req.ip);
    res.status(201).json(claim);
  })
);

offersRouter.post(
  "/redeem",
  requireAuth,
  validateBody(promotionsService.redeemClaimSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const result = await promotionsService.redeemClaimCode(
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.status(201).json(result);
  })
);

offersRouter.patch(
  "/:campaignId/status",
  requireAuth,
  validateBody(promotionsService.updateCampaignStatusSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await promotionsService.updateCampaignStatus(
      req.params.campaignId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

export const adminCampaignsRouter = Router();

adminCampaignsRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const rows = await promotionsService.listAdminCampaigns(status);
    res.json(rows);
  })
);

