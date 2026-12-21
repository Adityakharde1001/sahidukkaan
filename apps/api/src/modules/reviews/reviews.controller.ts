import { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as reviewsService from "./reviews.service";

export async function listReviewsHandler(req: Request, res: Response) {
  const reviews = await reviewsService.listReviewsForBusiness(req.params.businessId);
  res.json(reviews);
}

export async function createReviewHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const review = await reviewsService.createReview(req.params.businessId, req.user.userId, req.body);
  res.status(201).json(review);
}

export async function replyReviewHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const review = await reviewsService.replyToReview(
    req.params.businessId,
    req.params.reviewId,
    req.user.userId,
    req.user.roles,
    req.body.reply,
    req.ip
  );
  res.json(review);
}
