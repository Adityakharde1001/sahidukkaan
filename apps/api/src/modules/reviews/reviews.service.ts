import { Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

interface CreateReviewInput {
  rating: number;
  comment?: string;
}

export async function createReview(businessId: string, userId: string, input: CreateReviewInput) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (
    !business ||
    !business.isActive ||
    business.verificationStatus !== VerificationStatus.VERIFIED
  ) {
    throw AppError.notFound("Verified business not found");
  }

  if (business.ownerId === userId) {
    throw AppError.forbidden(
      "Business owners cannot review their own listing",
      "SELF_REVIEW_FORBIDDEN"
    );
  }

  const membership = await prisma.businessMember.findUnique({
    where: { businessId_userId: { businessId, userId } },
  });
  if (membership?.isActive) {
    throw AppError.forbidden(
      "Authorised business team members cannot review their own listing",
      "SELF_REVIEW_FORBIDDEN"
    );
  }

  const existing = await prisma.review.findUnique({
    where: { businessId_userId: { businessId, userId } },
  });
  if (existing) {
    throw AppError.conflict("You have already reviewed this business", "ALREADY_REVIEWED");
  }

  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({
      data: {
        businessId,
        userId,
        rating: input.rating,
        comment: input.comment?.trim() || null,
      },
      include: {
        user: { select: { id: true, fullName: true } },
      },
    });

    const agg = await tx.review.aggregate({
      where: { businessId, isHidden: false },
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
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, isActive: true, verificationStatus: true },
  });
  if (!business || !business.isActive) {
    throw AppError.notFound("Business not found");
  }

  return prisma.review.findMany({
    where: { businessId, isHidden: false },
    include: { user: { select: { id: true, fullName: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function replyToReview(
  businessId: string,
  reviewId: string,
  actorId: string,
  roles: Role[],
  reply: string,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles);

  const review = await prisma.review.findFirst({
    where: { id: reviewId, businessId },
  });
  if (!review) throw AppError.notFound("Review not found");

  const updated = await prisma.review.update({
    where: { id: reviewId },
    data: {
      merchantReply: reply.trim(),
      repliedAt: new Date(),
    },
    include: {
      user: { select: { id: true, fullName: true } },
    },
  });

  await recordAuditLog({
    actorId,
    action: "REVIEW_REPLIED",
    targetType: "Review",
    targetId: reviewId,
    metadata: { businessId },
    ipAddress,
  });

  return updated;
}
