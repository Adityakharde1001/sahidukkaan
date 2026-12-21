import { z } from "zod";
import { AnalyticsEventType, Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";
import { AppError } from "../../utils/AppError";

export const trackEventSchema = z.object({
  businessId: z.string().uuid(),
  eventType: z.enum([
    "IMPRESSION",
    "PROFILE_VIEW",
    "SEARCH_APPEARANCE",
    "CALL_CLICK",
    "DIRECTIONS_CLICK",
    "ENQUIRY",
    "OFFER_CLAIM",
  ]),
  source: z.string().trim().max(80).optional(),
});

export async function recordBusinessEvent(
  input: z.infer<typeof trackEventSchema>,
  userId?: string
) {
  const business = await prisma.business.findUnique({
    where: { id: input.businessId },
    select: { id: true, isActive: true, verificationStatus: true },
  });

  if (!business || !business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED) {
    return { tracked: false };
  }

  await prisma.analyticsEvent.create({
    data: {
      businessId: input.businessId,
      userId: userId ?? null,
      eventType: input.eventType as AnalyticsEventType,
      source: input.source?.trim() || null,
    },
  });

  return { tracked: true };
}

export async function getBusinessAnalyticsSummary(
  businessId: string,
  actorId: string,
  roles: Role[],
  days = 30
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles);

  const safeDays = Math.min(Math.max(days, 1), 365);
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const [
    business,
    eventCountsRaw,
    uniqueUserViews,
    enquiriesCount,
    bookingsCount,
    orders,
    lowStockItems,
    topItemsRaw,
  ] = await Promise.all([
    prisma.business.findUnique({
      where: { id: businessId },
      include: {
        photos: { select: { id: true } },
        hours: { select: { id: true } },
        services: { select: { id: true } },
        documents: { select: { id: true, status: true } },
      },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["eventType"],
      where: { businessId, createdAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.analyticsEvent.findMany({
      where: {
        businessId,
        eventType: AnalyticsEventType.PROFILE_VIEW,
        userId: { not: null },
        createdAt: { gte: since },
      },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.businessEnquiry.count({
      where: { businessId, createdAt: { gte: since } },
    }),
    prisma.bookingRequest.count({
      where: { businessId, createdAt: { gte: since } },
    }),
    prisma.consumerOrder.findMany({
      where: { businessId, createdAt: { gte: since } },
      select: { id: true, status: true, totalAmount: true },
    }),
    prisma.businessService.findMany({
      where: {
        businessId,
        OR: [{ stockQty: { lte: 5 } }, { isAvailable: false }],
      },
      select: { id: true, name: true, stockQty: true, isAvailable: true, categoryName: true },
      orderBy: { name: "asc" },
    }),
    prisma.consumerOrderItem.groupBy({
      by: ["itemName"],
      where: {
        order: {
          businessId,
          status: { not: "CANCELLED" },
          createdAt: { gte: since },
        },
      },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  if (!business) throw AppError.notFound("Business not found");

  const eventMap: Record<string, number> = {};
  for (const row of eventCountsRaw) {
    eventMap[row.eventType] = row._count._all;
  }

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const completedOrders = orders.filter((o) => o.status === "COMPLETED");
  const grossOrderValue = activeOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const completedRevenue = completedOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  // Genuine profile completeness evaluation
  const checks = [
    { key: "description", label: "Business description added", ok: Boolean(business.description && business.description.trim().length >= 20) },
    { key: "phone", label: "Public phone number configured", ok: Boolean(business.phone) },
    { key: "coords", label: "Map coordinates calibrated", ok: business.latitude != null && business.longitude != null },
    { key: "photos", label: "At least 1 real storefront photo", ok: business.photos.length > 0 },
    { key: "hours", label: "7-day operating schedule saved", ok: business.hours.length >= 7 },
    { key: "catalogue", label: "Menu / product / service items listed", ok: business.services.length > 0 },
    { key: "verified", label: "Admin business verification approved", ok: business.verificationStatus === VerificationStatus.VERIFIED },
  ];
  const passedChecks = checks.filter((c) => c.ok).length;
  const completenessScore = Math.round((passedChecks / checks.length) * 100);

  return {
    windowDays: safeDays,
    engagement: {
      impressions: eventMap.IMPRESSION || 0,
      profileViews: eventMap.PROFILE_VIEW || 0,
      uniqueLoggedInVisitors: uniqueUserViews.length,
      searchAppearances: eventMap.SEARCH_APPEARANCE || 0,
      callClicks: eventMap.CALL_CLICK || 0,
      directionsClicks: eventMap.DIRECTIONS_CLICK || 0,
      offerClaims: eventMap.OFFER_CLAIM || 0,
      enquiries: enquiriesCount,
      bookings: bookingsCount,
    },
    commerce: {
      ordersCount: activeOrders.length,
      completedOrdersCount: completedOrders.length,
      cancelledOrdersCount: orders.length - activeOrders.length,
      grossOrderValue: Math.round(grossOrderValue * 100) / 100,
      completedRevenue: Math.round(completedRevenue * 100) / 100,
      topItems: topItemsRaw.map((t) => ({
        itemName: t.itemName,
        quantitySold: t._sum.quantity || 0,
        revenue: Math.round(Number(t._sum.lineTotal || 0) * 100) / 100,
      })),
    },
    inventoryAlerts: lowStockItems,
    profileCompleteness: {
      score: completenessScore,
      checks,
    },
  };
}

