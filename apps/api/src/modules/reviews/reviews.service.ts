import { prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";

interface CreateReviewInput {
  rating: number;
  comment?: string;
}

export async function createReview(businessId: string, userId: string, input: CreateReviewInput) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business || !business.isActive) throw AppError.notFound("Business not found");

  const existing = await prisma.review.findUnique({
    where: { businessId_userId: { businessId, userId } },
  });
  if (existing) throw AppError.conflict("You have already reviewed this business", "ALREADY_REVIEWED");

  // Create the review and recalculate the business's cached rating atomically.
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({
      data: { businessId, userId, rating: input.rating, comment: input.comment },
    });

    const agg = await tx.review.aggregate({
      where: { businessId },
      _avg: { rating: true },
      _count: true,
    });

    await tx.business.update({
      where: { id: businessId },
      data: {
        avgRating: agg._avg.rating ?? 0,
        reviewCount: agg._count,
      },
    });

    return review;
  });
}

export async function listReviewsForBusiness(businessId: string) {
  return prisma.review.findMany({
    where: { businessId },
    include: { user: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: "desc" },
  });
}
