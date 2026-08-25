import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { asyncHandler } from "../../utils/asyncHandler";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { createBusinessSchema, updateBusinessSchema } from "./businesses.schema";
import {
  createBusinessHandler,
  deactivateBusinessHandler,
  getBusinessHandler,
  searchBusinessesHandler,
  updateBusinessHandler,
  verifyBusinessHandler,
} from "./businesses.controller";
import { reviewsRouter } from "../reviews/reviews.routes";

export const businessesRouter = Router();

businessesRouter.get("/", asyncHandler(searchBusinessesHandler));
businessesRouter.get("/:id", asyncHandler(getBusinessHandler));

businessesRouter.post(
  "/",
  requireAuth,
  requireRole(Role.OWNER, Role.ADMIN),
  validateBody(createBusinessSchema),
  asyncHandler(createBusinessHandler)
);

businessesRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.OWNER, Role.ADMIN),
  validateBody(updateBusinessSchema),
  asyncHandler(updateBusinessHandler)
);

businessesRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.OWNER, Role.ADMIN),
  asyncHandler(deactivateBusinessHandler)
);

businessesRouter.patch(
  "/:id/verify",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(verifyBusinessHandler)
);

// nested: /api/businesses/:businessId/reviews
businessesRouter.use("/:businessId/reviews", reviewsRouter);
