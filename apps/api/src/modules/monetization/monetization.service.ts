import crypto from "crypto";
import { z } from "zod";
import {
  SubscriptionPlanCode,
  SubscriptionStatus,
  VerificationStatus,
  prisma,
} from "@sahidukkaan/database";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";
import { notifyUser } from "../notifications/notifications.service";

export type MonetizationPlanDef = {
  planCode: SubscriptionPlanCode;
  planName: string;
  phase: string;
  amountInr: number;
  billingCycle: string;
  summary: string;
  eligibility: string;
  terms: string;
};

export const MONETIZATION_PLANS: MonetizationPlanDef[] = [
  {
    planCode: "FREE_PHASE1",
    planName: "Phase 1 Verified Local Listing",
    phase: "Phase 1 (Active)",
    amountInr: 0,
    billingCycle: "MONTHLY",
    summary: "Standard verified profile, customer enquiries, operating hours, and photo gallery in your city.",
    eligibility: "Requires admin-verified SahiDukkaan business identity.",
    terms: "₹0 onboarding and ₹0 monthly fee for Phase 1 hyperlocal Shrirampur rollout.",
  },
  {
    planCode: "VERIFIED_GROWTH",
    planName: "Merchant Growth & Promotions Suite",
    phase: "Phase 3 (Commercial Pilot)",
    amountInr: 499,
    billingCycle: "MONTHLY",
    summary: "Store-counter coupon campaigns, priority category analytics, and seasonal catalogue scheduling.",
    eligibility: "Verified active business required. No guaranteed traffic or revenue uplift.",
    terms: "Invoiced per billing cycle with transparent GST-ready record; cancellable before renewal.",
  },
  {
    planCode: "SPONSORED_SLOT",
    planName: "Explicitly Badged Sponsored Placement",
    phase: "Phase 3 (Commercial Pilot)",
    amountInr: 999,
    billingCycle: "30_DAYS",
    summary: "Highlighted placement labelled clearly as 'Sponsored' inside relevant local search & offers.",
    eligibility: "Verified business with compliant offers and active local operations.",
    terms: "All sponsored results remain clearly separated and badged; never overrides truthfulness filters.",
  },
  {
    planCode: "LEAD_PACKAGE",
    planName: "Qualified Local Enquiry Insights Pack",
    phase: "Phase 3 (Commercial Pilot)",
    amountInr: 799,
    billingCycle: "PACK_30D",
    summary: "Structured enquiry routing and response SLA tracking for high-ticket service & B2B queries.",
    eligibility: "Verified business profile with active contact number & operating hours.",
    terms: "Charges only for genuine verified platform enquiry workflow tools.",
  },
];

export const requestSubscriptionSchema = z.object({
  businessId: z.string().uuid(),
  planCode: z.enum(["FREE_PHASE1", "VERIFIED_GROWTH", "SPONSORED_SLOT", "LEAD_PACKAGE"]),
  notes: z.string().trim().max(400).optional(),
});

export const adminUpdateSubscriptionSchema = z.object({
  status: z.enum(["PENDING_PAYMENT", "ACTIVE", "CANCELLED", "EXPIRED"]),
  notes: z.string().trim().max(500).optional(),
});

function buildInvoiceNumber(): string {
  return `SD-INV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function getMonetizationCatalog() {
  return {
    onlinePaymentConfigured: Boolean(env.PAYMENT_PROVIDER),
    paymentProvider: env.PAYMENT_PROVIDER ?? null,
    plans: MONETIZATION_PLANS,
  };
}

export async function requestMerchantSubscription(
  input: z.infer<typeof requestSubscriptionSchema>,
  userId: string,
  roles: any[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(input.businessId, userId, roles);

  const business = await prisma.business.findUnique({
    where: { id: input.businessId },
    select: { id: true, name: true, verificationStatus: true, isActive: true },
  });
  if (!business || !business.isActive) {
    throw AppError.notFound("Business not found");
  }
  if (business.verificationStatus !== VerificationStatus.VERIFIED) {
    throw AppError.forbidden(
      "Only admin-verified businesses can enroll in commercial plans or promotional billing.",
      "VERIFIED_BUSINESS_REQUIRED"
    );
  }

  const plan = MONETIZATION_PLANS.find((p) => p.planCode === input.planCode);
  if (!plan) throw AppError.badRequest("Unknown subscription plan", "INVALID_PLAN");

  const isFree = plan.amountInr === 0;
  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 86_400_000);

  const record = await prisma.merchantSubscription.create({
    data: {
      businessId: business.id,
      requestedById: userId,
      planCode: plan.planCode as SubscriptionPlanCode,
      planName: plan.planName,
      billingCycle: plan.billingCycle,
      amountInr: plan.amountInr,
      invoiceNumber: buildInvoiceNumber(),
      status: isFree ? SubscriptionStatus.ACTIVE : SubscriptionStatus.PENDING_PAYMENT,
      paymentMode: isFree
        ? "FREE_PHASE1"
        : env.PAYMENT_PROVIDER
        ? `GATEWAY_${env.PAYMENT_PROVIDER}`
        : "OFFLINE_INVOICE_PENDING",
      notes: input.notes?.trim() || null,
      startsAt: isFree ? now : null,
      endsAt: isFree ? thirtyDays : null,
    },
    include: {
      business: { select: { id: true, name: true, city: true } },
    },
  });

  await recordAuditLog({
    actorId: userId,
    action: "MERCHANT_SUBSCRIPTION_REQUESTED",
    targetType: "MerchantSubscription",
    targetId: record.id,
    metadata: {
      businessId: business.id,
      planCode: plan.planCode,
      amountInr: plan.amountInr,
      status: record.status,
      invoiceNumber: record.invoiceNumber,
    },
    ipAddress,
  });

  return record;
}

export async function listMySubscriptions(userId: string) {
  return prisma.merchantSubscription.findMany({
    where: {
      OR: [
        { requestedById: userId },
        { business: { ownerId: userId } },
      ],
    },
    include: {
      business: { select: { id: true, name: true, city: true, verificationStatus: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listAdminSubscriptions(status?: SubscriptionStatus) {
  return prisma.merchantSubscription.findMany({
    where: { ...(status ? { status } : {}) },
    include: {
      business: { select: { id: true, name: true, city: true, verificationStatus: true } },
      requestedBy: { select: { id: true, fullName: true, email: true } },
      approvedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function adminUpdateSubscription(
  subscriptionId: string,
  adminId: string,
  input: z.infer<typeof adminUpdateSubscriptionSchema>,
  ipAddress?: string
) {
  const existing = await prisma.merchantSubscription.findUnique({
    where: { id: subscriptionId },
    include: { business: { select: { ownerId: true, name: true } } },
  });
  if (!existing) throw AppError.notFound("Subscription record not found");

  const now = new Date();
  const activating = input.status === "ACTIVE";
  const updated = await prisma.merchantSubscription.update({
    where: { id: subscriptionId },
    data: {
      status: input.status as SubscriptionStatus,
      approvedById: activating ? adminId : existing.approvedById,
      notes: input.notes?.trim() || existing.notes,
      startsAt: activating && !existing.startsAt ? now : existing.startsAt,
      endsAt: activating && !existing.endsAt ? new Date(now.getTime() + 30 * 86_400_000) : existing.endsAt,
    },
    include: {
      business: { select: { id: true, name: true, city: true } },
    },
  });

  await recordAuditLog({
    actorId: adminId,
    action: "MERCHANT_SUBSCRIPTION_UPDATED",
    targetType: "MerchantSubscription",
    targetId: subscriptionId,
    metadata: { invoiceNumber: existing.invoiceNumber, status: input.status },
    ipAddress,
  });

  await notifyUser({
    userId: existing.business.ownerId,
    title: `Billing Update (${existing.invoiceNumber})`,
    message: `${existing.business.name} — ${existing.planName} status: ${input.status}.`,
    category: "SYSTEM",
    linkHref: "/merchant",
  });

  return updated;
}
