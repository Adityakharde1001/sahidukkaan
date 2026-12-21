import { z } from "zod";
import {
  AnalyticsEventType,
  CampaignStatus,
  OfferType,
  Role,
  VerificationStatus,
  prisma,
} from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

export const createCampaignSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(5).max(1000),
  offerType: z
    .enum(["PERCENTAGE", "FLAT_DISCOUNT", "COUPON_CODE", "COMBO_DEAL", "SPONSORED_PROMO"])
    .default("PERCENTAGE"),
  discountPercent: z.coerce.number().int().min(1).max(90).optional(),
  discountFlat: z.coerce.number().min(1).max(100000).optional(),
  minOrderAmount: z.coerce.number().min(0).max(500000).optional(),
  couponCode: z.string().trim().min(3).max(30).optional(),
  terms: z.string().trim().max(1000).optional(),
  targetLocality: z.string().trim().min(2).max(120).default("Shrirampur"),
  audience: z.string().trim().min(2).max(120).default("All Local Customers"),
  budgetAmount: z.coerce.number().min(0).max(5000000).optional(),
  dailyLimit: z.coerce.number().int().min(1).max(10000).optional(),
  totalRedemptionLimit: z.coerce.number().int().min(1).max(100000).optional(),
  isSponsored: z.boolean().optional().default(false),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  submitForApproval: z.boolean().optional().default(true),
});

export const updateCampaignStatusSchema = z.object({
  status: z.enum([
    "DRAFT",
    "SUBMITTED",
    "PENDING_APPROVAL",
    "APPROVED",
    "ACTIVE",
    "COMPLETED",
    "REJECTED",
  ]),
  reviewerNotes: z.string().trim().max(500).optional(),
});

export const redeemClaimSchema = z.object({
  claimCode: z.string().trim().min(4).max(40),
  orderAmount: z.coerce.number().min(0).max(5000000).optional(),
});

export async function createPromotionCampaign(
  businessId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof createCampaignSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "promotions");

  const start = new Date(input.startDate);
  const end = new Date(input.endDate);
  if (end <= start) {
    throw AppError.badRequest("End date must be after start date", "INVALID_DATE_RANGE");
  }

  const normalizedCode = input.couponCode
    ? input.couponCode.toUpperCase().replace(/[^A-Z0-9_-]/g, "")
    : null;

  if (normalizedCode) {
    const dup = await prisma.promotionCampaign.findUnique({ where: { couponCode: normalizedCode } });
    if (dup) {
      throw AppError.conflict(`Coupon code "${normalizedCode}" is already in use`, "COUPON_EXISTS");
    }
  }

  const campaign = await prisma.promotionCampaign.create({
    data: {
      businessId,
      createdById: actorId,
      title: input.title,
      description: input.description,
      offerType: input.offerType as OfferType,
      discountPercent: input.discountPercent ?? null,
      discountFlat: input.discountFlat ?? null,
      minOrderAmount: input.minOrderAmount ?? null,
      couponCode: normalizedCode,
      terms: input.terms?.trim() || null,
      targetLocality: input.targetLocality,
      audience: input.audience,
      budgetAmount: input.budgetAmount ?? null,
      dailyLimit: input.dailyLimit ?? null,
      totalRedemptionLimit: input.totalRedemptionLimit ?? null,
      isSponsored: input.isSponsored || input.offerType === "SPONSORED_PROMO",
      startDate: start,
      endDate: end,
      status: input.submitForApproval
        ? CampaignStatus.PENDING_APPROVAL
        : CampaignStatus.DRAFT,
    },
    include: {
      business: { select: { id: true, name: true, city: true, area: true } },
    },
  });

  await recordAuditLog({
    actorId,
    action: "CAMPAIGN_CREATED",
    targetType: "PromotionCampaign",
    targetId: campaign.id,
    metadata: { businessId, status: campaign.status },
    ipAddress,
  });

  return campaign;
}

export async function listPublicOffers(filters: { locality?: string; search?: string }) {
  const now = new Date();
  const q = filters.search?.trim();
  const loc = filters.locality?.trim();

  return prisma.promotionCampaign.findMany({
    where: {
      status: { in: [CampaignStatus.APPROVED, CampaignStatus.ACTIVE] },
      startDate: { lte: now },
      endDate: { gte: now },
      business: {
        isActive: true,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      ...(loc ? { targetLocality: { contains: loc, mode: "insensitive" } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
              { business: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      business: {
        select: { id: true, name: true, city: true, area: true, avgRating: true },
      },
      _count: {
        select: { claims: true, redemptions: true },
      },
    },
    orderBy: [{ isSponsored: "desc" }, { createdAt: "desc" }],
    take: 40,
  });
}

export async function listBusinessCampaigns(
  businessId: string,
  actorId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "promotions");

  const campaigns = await prisma.promotionCampaign.findMany({
    where: { businessId },
    include: {
      _count: {
        select: { claims: true, redemptions: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Compute actual attributed orders strictly for campaigns with couponCode matches
  const orders = await prisma.consumerOrder.findMany({
    where: { businessId, promoCode: { not: null }, status: { not: "CANCELLED" } },
    select: { promoCode: true, totalAmount: true },
  });

  return campaigns.map((cmp) => {
    const matchedOrders = cmp.couponCode
      ? orders.filter((o) => o.promoCode?.toUpperCase() === cmp.couponCode?.toUpperCase())
      : [];
    return {
      ...cmp,
      attributedOrdersCount: matchedOrders.length,
      attributedOrdersRevenue: matchedOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0),
    };
  });
}

export async function listAdminCampaigns(status?: string) {
  const validStatuses = [
    "DRAFT",
    "SUBMITTED",
    "PENDING_APPROVAL",
    "APPROVED",
    "ACTIVE",
    "COMPLETED",
    "REJECTED",
  ];
  const whereStatus =
    status && validStatuses.includes(status) ? (status as CampaignStatus) : undefined;

  return prisma.promotionCampaign.findMany({
    where: whereStatus ? { status: whereStatus } : undefined,
    include: {
      business: { select: { id: true, name: true, city: true, area: true, verificationStatus: true } },
      createdBy: { select: { id: true, fullName: true, email: true } },
      _count: { select: { claims: true, redemptions: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function updateCampaignStatus(
  campaignId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateCampaignStatusSchema>,
  ipAddress?: string
) {
  const existing = await prisma.promotionCampaign.findUnique({ where: { id: campaignId } });
  if (!existing) throw AppError.notFound("Promotion campaign not found");

  const isAdmin = hasAnyRole({ role: roles[0] ?? Role.USER, roles }, Role.ADMIN);
  const adminOnlyTargets = ["APPROVED", "REJECTED", "ACTIVE"];

  if (!isAdmin) {
    await assertOwnershipOrAdmin(existing.businessId, actorId, roles, "promotions");
    if (adminOnlyTargets.includes(input.status)) {
      if (input.status !== "ACTIVE" || existing.status !== "APPROVED") {
        throw AppError.forbidden(
          "Only platform administrators can approve or reject campaigns before activation",
          "ADMIN_APPROVAL_REQUIRED"
        );
      }
    }
  }

  const updated = await prisma.promotionCampaign.update({
    where: { id: campaignId },
    data: {
      status: input.status as CampaignStatus,
      ...(isAdmin
        ? {
            reviewedById: actorId,
            reviewerNotes: input.reviewerNotes?.trim() || null,
            reviewedAt: new Date(),
          }
        : {}),
    },
    include: {
      business: { select: { id: true, name: true, city: true, area: true } },
      _count: { select: { claims: true, redemptions: true } },
    },
  });

  await recordAuditLog({
    actorId,
    action: "CAMPAIGN_STATUS_UPDATED",
    targetType: "PromotionCampaign",
    targetId: campaignId,
    metadata: { status: input.status },
    ipAddress,
  });

  return updated;
}

export async function claimOffer(campaignId: string, userId: string, ipAddress?: string) {
  const now = new Date();
  const campaign = await prisma.promotionCampaign.findUnique({
    where: { id: campaignId },
    include: { _count: { select: { claims: true, redemptions: true } } },
  });

  if (!campaign) throw AppError.notFound("Promotion campaign not found");
  if (campaign.status !== "APPROVED" && campaign.status !== "ACTIVE") {
    throw AppError.badRequest("This offer is not currently active", "CAMPAIGN_INACTIVE");
  }
  if (now < campaign.startDate || now > campaign.endDate) {
    throw AppError.badRequest("This offer is outside its valid validity period", "CAMPAIGN_EXPIRED");
  }
  if (
    campaign.totalRedemptionLimit !== null &&
    campaign._count.redemptions >= campaign.totalRedemptionLimit
  ) {
    throw AppError.conflict("Offer redemption budget exhausted", "OFFER_LIMIT_REACHED");
  }

  const existingClaim = await prisma.couponClaim.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
  if (existingClaim) {
    throw AppError.conflict("You have already claimed this offer", "ALREADY_CLAIMED");
  }

  const randomCode = `SD-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const claim = await prisma.$transaction(async (tx) => {
    const created = await tx.couponClaim.create({
      data: {
        campaignId,
        userId,
        claimCode: randomCode,
      },
      include: {
        campaign: {
          include: {
            business: { select: { id: true, name: true, city: true, area: true } },
          },
        },
      },
    });

    await tx.analyticsEvent.create({
      data: {
        businessId: campaign.businessId,
        userId,
        eventType: AnalyticsEventType.OFFER_CLAIM,
        source: "offers_marketplace",
      },
    });

    return created;
  });

  await recordAuditLog({
    actorId: userId,
    action: "OFFER_CLAIMED",
    targetType: "CouponClaim",
    targetId: claim.id,
    metadata: { campaignId, claimCode: claim.claimCode },
    ipAddress,
  });

  return claim;
}

export async function listMyClaims(userId: string) {
  return prisma.couponClaim.findMany({
    where: { userId },
    include: {
      campaign: {
        include: {
          business: { select: { id: true, name: true, city: true, area: true } },
        },
      },
      redemption: true,
    },
    orderBy: { claimedAt: "desc" },
  });
}

export async function redeemClaimCode(
  actorId: string,
  roles: Role[],
  input: z.infer<typeof redeemClaimSchema>,
  ipAddress?: string
) {
  const claim = await prisma.couponClaim.findUnique({
    where: { claimCode: input.claimCode.trim().toUpperCase() },
    include: { campaign: true },
  });

  if (!claim) throw AppError.notFound("Invalid voucher / claim code");
  await assertOwnershipOrAdmin(claim.campaign.businessId, actorId, roles, "promotions");

  if (claim.isRedeemed) {
    throw AppError.conflict("Voucher has already been redeemed", "ALREADY_REDEEMED");
  }

  const now = new Date();
  if (now < claim.campaign.startDate || now > claim.campaign.endDate) {
    throw AppError.badRequest("Offer validity dates have expired", "CAMPAIGN_EXPIRED");
  }
  if (claim.campaign.status !== "APPROVED" && claim.campaign.status !== "ACTIVE") {
    throw AppError.badRequest("Campaign is not active", "CAMPAIGN_INACTIVE");
  }

  const orderAmount = input.orderAmount ?? 0;
  if (claim.campaign.minOrderAmount !== null && orderAmount < Number(claim.campaign.minOrderAmount)) {
    throw AppError.badRequest(
      `Minimum order amount of ₹${Number(claim.campaign.minOrderAmount)} is required`,
      "MIN_ORDER_NOT_MET"
    );
  }

  let discountApplied = 0;
  if (claim.campaign.discountPercent) {
    discountApplied = Math.round(((orderAmount * claim.campaign.discountPercent) / 100) * 100) / 100;
  } else if (claim.campaign.discountFlat) {
    discountApplied = Number(claim.campaign.discountFlat);
  }
  if (orderAmount > 0 && discountApplied > orderAmount) {
    discountApplied = orderAmount;
  }

  const redemption = await prisma.$transaction(async (tx) => {
    if (claim.campaign.totalRedemptionLimit !== null) {
      const currentRedemptions = await tx.couponRedemption.count({
        where: { campaignId: claim.campaignId },
      });
      if (currentRedemptions >= claim.campaign.totalRedemptionLimit) {
        throw AppError.conflict("Total campaign redemption cap reached", "OFFER_LIMIT_REACHED");
      }
    }

    if (claim.campaign.dailyLimit !== null) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const todayCount = await tx.couponRedemption.count({
        where: { campaignId: claim.campaignId, redeemedAt: { gte: startOfDay } },
      });
      if (todayCount >= claim.campaign.dailyLimit) {
        throw AppError.conflict("Daily offer redemption limit reached", "DAILY_LIMIT_REACHED");
      }
    }

    await tx.couponClaim.update({
      where: { id: claim.id },
      data: { isRedeemed: true, redeemedAt: now },
    });

    return tx.couponRedemption.create({
      data: {
        campaignId: claim.campaignId,
        claimId: claim.id,
        userId: claim.userId,
        businessId: claim.campaign.businessId,
        discountApplied,
        redeemedById: actorId,
      },
      include: {
        claim: true,
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
  });

  await recordAuditLog({
    actorId,
    action: "COUPON_REDEEMED",
    targetType: "CouponRedemption",
    targetId: redemption.id,
    metadata: { claimCode: claim.claimCode, discountApplied },
    ipAddress,
  });

  return redemption;
}
