import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { createReviewHandler, listReviewsHandler } from "./reviews.controller";

export const reviewsRouter = Router({ mergeParams: true });

const createReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

reviewsRouter.get("/", asyncHandler(listReviewsHandler));
reviewsRouter.post("/", requireAuth, validateBody(createReviewSchema), asyncHandler(createReviewHandler));
