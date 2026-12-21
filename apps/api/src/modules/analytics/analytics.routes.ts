import { Router } from "express";
import { optionalAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { asyncHandler } from "../../utils/asyncHandler";
import * as analyticsService from "./analytics.service";

export const analyticsRouter = Router();

analyticsRouter.post(
  "/track",
  optionalAuth,
  validateBody(analyticsService.trackEventSchema),
  asyncHandler(async (req, res) => {
    const result = await analyticsService.recordBusinessEvent(req.body, req.user?.userId);
    res.status(201).json(result);
  })
);

