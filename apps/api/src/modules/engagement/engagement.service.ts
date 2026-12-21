import { z } from "zod";
import { ClaimStatus, EnquiryStatus, ReportStatus, Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

export const createEnquirySchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerPhone: z.string().trim().min(10).max(15),
  customerEmail: z.string().trim().email().optional().or(z.literal("")),
  message: z.string().trim().min(5).max(1500),
});

export const replyEnquirySchema = z.object({
  reply: z.string().trim().min(2).max(1500),
  status: z.enum(["IN_PROGRESS", "RESPONDED", "CLOSED"]).optional().default("RESPONDED"),
});

export const createClaimSchema = z.object({
  businessEmail: z.string().trim().email().optional().or(z.literal("")),
  businessPhone: z.string().trim().min(10).max(15).optional().or(z.literal("")),
  evidenceNote: z.string().trim().min(10).max(1500),
});

export const reviewClaimSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewerNotes: z.string().trim().max(500).optional(),
});

export const createReportSchema = z
  .object({
    targetType: z.enum(["BUSINESS", "REVIEW"]),
    businessId: z.string().uuid().optional(),
    reviewId: z.string().uuid().optional(),
    reason: z.string().trim().min(3).max(160),
    details: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) => (d.targetType === "BUSINESS" ? Boolean(d.businessId) : Boolean(d.reviewId)),
    { message: "Target ID must match targetType" }
  );

export const resolveReportSchema = z.object({
  status: z.enum(["REVIEWED", "RESOLVED", "DISMISSED"]),
  adminNotes: z.string().trim().max(500).optional(),
  hideReview: z.boolean().optional().default(false),
});

export async function createBusinessEnquiry(
  businessId: string,
  input: z.infer<typeof createEnquirySchema>,
  userId?: string,
  ipAddress?: string
) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business || !business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED) {
    throw AppError.notFound("Verified business not found");
  }

  const enquiry = await prisma.businessEnquiry.create({
    data: {
      businessId,
      userId: userId ?? null,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail?.trim() || null,
      message: input.message,
      status: EnquiryStatus.OPEN,
    },
  });

  await recordAuditLog({
    actorId: userId ?? null,
    action: "ENQUIRY_CREATED",
    targetType: "BusinessEnquiry",
    targetId: enquiry.id,
    metadata: { businessId },
    ipAddress,
  });

  return enquiry;
}

export async function listMyEnquiries(userId: string) {
  return prisma.businessEnquiry.findMany({
    where: { userId },
    include: {
      business: {
        select: { id: true, name: true, city: true, area: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listBusinessEnquiries(
  businessId: string,
  userId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  return prisma.businessEnquiry.findMany({
    where: { businessId },
    orderBy: { createdAt: "desc" },
  });
}

export async function replyBusinessEnquiry(
  businessId: string,
  enquiryId: string,
  userId: string,
  roles: Role[],
  input: z.infer<typeof replyEnquirySchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  const existing = await prisma.businessEnquiry.findFirst({
    where: { id: enquiryId, businessId },
  });
  if (!existing) throw AppError.notFound("Enquiry not found");

  const updated = await prisma.businessEnquiry.update({
    where: { id: enquiryId },
    data: {
      merchantReply: input.reply,
      repliedAt: new Date(),
      status: input.status as EnquiryStatus,
    },
  });

  await recordAuditLog({
    actorId: userId,
    action: "ENQUIRY_REPLIED",
    targetType: "BusinessEnquiry",
    targetId: enquiryId,
    metadata: { businessId, status: input.status },
    ipAddress,
  });

  return updated;
}

export async function submitClaimRequest(
  businessId: string,
  claimantUserId: string,
  input: z.infer<typeof createClaimSchema>,
  ipAddress?: string
) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business || !business.isActive) {
    throw AppError.notFound("Business not found");
  }
  if (business.isClaimed) {
    throw AppError.conflict("This business profile is already claimed", "ALREADY_CLAIMED");
  }

  const existingPending = await prisma.claimRequest.findFirst({
    where: {
      businessId,
      claimantUserId,
      status: ClaimStatus.PENDING,
    },
  });
  if (existingPending) {
    throw AppError.conflict("You already have a pending claim request for this listing", "CLAIM_PENDING");
  }

  const claim = await prisma.claimRequest.create({
    data: {
      businessId,
      claimantUserId,
      businessEmail: input.businessEmail?.trim() || null,
      businessPhone: input.businessPhone?.trim() || null,
      evidenceNote: input.evidenceNote,
    },
  });

  await recordAuditLog({
    actorId: claimantUserId,
    action: "CLAIM_SUBMITTED",
    targetType: "ClaimRequest",
    targetId: claim.id,
    metadata: { businessId },
    ipAddress,
  });

  return claim;
}

export async function listAdminClaims(status?: ClaimStatus) {
  return prisma.claimRequest.findMany({
    where: { ...(status ? { status } : {}) },
    include: {
      business: { select: { id: true, name: true, city: true, isClaimed: true } },
      claimant: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function reviewClaimRequest(
  claimId: string,
  adminId: string,
  input: z.infer<typeof reviewClaimSchema>,
  ipAddress?: string
) {
  const claim = await prisma.claimRequest.findUnique({ where: { id: claimId } });
  if (!claim) throw AppError.notFound("Claim request not found");

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.claimRequest.update({
      where: { id: claimId },
      data: {
        status: input.status as ClaimStatus,
        reviewerNotes: input.reviewerNotes?.trim() || null,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });

    if (input.status === "APPROVED") {
      await tx.business.update({
        where: { id: claim.businessId },
        data: {
          ownerId: claim.claimantUserId,
          isClaimed: true,
        },
      });

      await tx.businessMember.upsert({
        where: {
          businessId_userId: { businessId: claim.businessId, userId: claim.claimantUserId },
        },
        update: {
          memberRole: "OWNER",
          canManageCatalogue: true,
          canManageOrders: true,
          canManagePromotions: true,
          isActive: true,
        },
        create: {
          businessId: claim.businessId,
          userId: claim.claimantUserId,
          memberRole: "OWNER",
          canManageCatalogue: true,
          canManageOrders: true,
          canManagePromotions: true,
        },
      });

      const user = await tx.user.findUnique({
        where: { id: claim.claimantUserId },
        select: { role: true, roles: true },
      });
      if (user) {
        const mergedRoles = Array.from(new Set<Role>([...user.roles, user.role, Role.OWNER]));
        await tx.user.update({
          where: { id: claim.claimantUserId },
          data: {
            role: user.role === Role.USER ? Role.OWNER : user.role,
            roles: mergedRoles,
          },
        });
      }
    }

    return res;
  });

  await recordAuditLog({
    actorId: adminId,
    action: input.status === "APPROVED" ? "CLAIM_APPROVED" : "CLAIM_REJECTED",
    targetType: "ClaimRequest",
    targetId: claimId,
    metadata: { businessId: claim.businessId, claimantUserId: claim.claimantUserId },
    ipAddress,
  });

  return updated;
}

export async function createReport(
  input: z.infer<typeof createReportSchema>,
  reporterId?: string,
  ipAddress?: string
) {
  let resolvedBusinessId = input.businessId ?? null;

  if (input.targetType === "REVIEW" && input.reviewId) {
    const rev = await prisma.review.findUnique({ where: { id: input.reviewId } });
    if (!rev) throw AppError.notFound("Reported review not found");
    resolvedBusinessId = rev.businessId;
  } else if (input.targetType === "BUSINESS" && input.businessId) {
    const biz = await prisma.business.findUnique({ where: { id: input.businessId } });
    if (!biz) throw AppError.notFound("Reported business not found");
  }

  const report = await prisma.businessReport.create({
    data: {
      targetType: input.targetType,
      businessId: resolvedBusinessId,
      reviewId: input.reviewId ?? null,
      reporterId: reporterId ?? null,
      reason: input.reason,
      details: input.details?.trim() || null,
      status: ReportStatus.OPEN,
    },
  });

  await recordAuditLog({
    actorId: reporterId ?? null,
    action: "REPORT_SUBMITTED",
    targetType: "BusinessReport",
    targetId: report.id,
    metadata: { targetType: report.targetType, businessId: resolvedBusinessId },
    ipAddress,
  });

  return report;
}

export async function listAdminReports(status?: ReportStatus) {
  return prisma.businessReport.findMany({
    where: { ...(status ? { status } : {}) },
    include: {
      business: { select: { id: true, name: true, city: true } },
      review: {
        select: {
          id: true,
          rating: true,
          comment: true,
          isHidden: true,
          user: { select: { id: true, fullName: true } },
        },
      },
      reporter: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function resolveAdminReport(
  reportId: string,
  adminId: string,
  input: z.infer<typeof resolveReportSchema>,
  ipAddress?: string
) {
  const report = await prisma.businessReport.findUnique({ where: { id: reportId } });
  if (!report) throw AppError.notFound("Report not found");

  const updated = await prisma.$transaction(async (tx) => {
    const nextReport = await tx.businessReport.update({
      where: { id: reportId },
      data: {
        status: input.status as ReportStatus,
        adminNotes: input.adminNotes?.trim() || null,
      },
    });

    if (input.hideReview && report.reviewId) {
      const hiddenReview = await tx.review.update({
        where: { id: report.reviewId },
        data: { isHidden: true },
      });

      const agg = await tx.review.aggregate({
        where: { businessId: hiddenReview.businessId, isHidden: false },
        _avg: { rating: true },
        _count: true,
      });

      await tx.business.update({
        where: { id: hiddenReview.businessId },
        data: {
          avgRating: agg._avg.rating ?? 0,
          reviewCount: agg._count,
        },
      });
    }

    return nextReport;
  });

  await recordAuditLog({
    actorId: adminId,
    action: "REPORT_RESOLVED",
    targetType: "BusinessReport",
    targetId: reportId,
    metadata: { status: input.status, hideReview: Boolean(input.hideReview) },
    ipAddress,
  });

  return updated;
}

