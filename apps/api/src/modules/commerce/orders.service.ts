import { z } from "zod";
import {
  BookingStatus,
  ConsumerFulfilmentType,
  ConsumerOrderStatus,
  DayOfWeek,
  PaymentStatus,
  Role,
  VerificationStatus,
  prisma,
} from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { notifyUser } from "../notifications/notifications.service";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

export const createConsumerOrderSchema = z.object({
  businessId: z.string().uuid(),
  branchId: z.string().uuid().optional(),
  fulfilmentType: z.enum(["DELIVERY", "PICKUP", "DINE_IN"]).default("PICKUP"),
  paymentMethod: z.enum(["CASH_ON_DELIVERY", "PAY_AT_STORE"]).default("CASH_ON_DELIVERY"),
  deliveryAddress: z.string().trim().max(500).optional(),
  customerPhone: z.string().trim().min(10).max(15).optional(),
  notes: z.string().trim().max(500).optional(),
  promoCode: z.string().trim().min(3).max(40).optional(),
  items: z
    .array(
      z.object({
        serviceId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
        variantName: z.string().trim().max(60).optional(),
        addonNames: z.array(z.string().trim().max(60)).max(10).optional(),
      })
    )
    .min(1)
    .max(40),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "ACCEPTED",
    "PROCESSING",
    "READY",
    "DISPATCHED",
    "COMPLETED",
    "CANCELLED",
  ]),
  cancellationReason: z.string().trim().max(300).optional(),
});

export const createBookingSchema = z.object({
  bookingType: z.enum(["TABLE", "APPOINTMENT"]).default("TABLE"),
  bookingDate: z.string().datetime(),
  partySize: z.number().int().min(1).max(30).default(2),
  customerPhone: z.string().trim().min(10).max(15),
  notes: z.string().trim().max(400).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["CONFIRMED", "CANCELLED", "COMPLETED"]),
  merchantNote: z.string().trim().max(400).optional(),
});

interface VariantOption {
  name: string;
  priceDelta?: number;
}
interface AddonOption {
  name: string;
  price: number;
}

export async function createConsumerOrder(
  customerId: string,
  input: z.infer<typeof createConsumerOrderSchema>,
  ipAddress?: string
) {
  if (input.fulfilmentType === "DELIVERY" && !input.deliveryAddress?.trim()) {
    throw AppError.badRequest(
      "Delivery address is required when fulfilmentType is DELIVERY",
      "DELIVERY_ADDRESS_REQUIRED"
    );
  }

  const business = await prisma.business.findUnique({ where: { id: input.businessId } });
  if (
    !business ||
    !business.isActive ||
    business.verificationStatus !== VerificationStatus.VERIFIED
  ) {
    throw AppError.notFound("Verified business not found");
  }

  const order = await prisma.$transaction(async (tx) => {
    const linePayloads: Array<{
      serviceId: string;
      itemName: string;
      unitPrice: number;
      quantity: number;
      variantName: string | null;
      addonsSummary: string | null;
      lineTotal: number;
    }> = [];

    let subtotal = 0;

    for (const reqItem of input.items) {
      const service = await tx.businessService.findFirst({
        where: { id: reqItem.serviceId, businessId: input.businessId },
      });

      if (!service) {
        throw AppError.notFound(`Catalogue item ${reqItem.serviceId} not found for this business`);
      }
      if (!service.isAvailable) {
        throw AppError.conflict(`"${service.name}" is currently unavailable`, "ITEM_UNAVAILABLE");
      }
      if (service.price === null || Number(service.price) <= 0) {
        throw AppError.badRequest(
          `"${service.name}" must have a valid positive price (> ₹0) to be ordered`,
          "ITEM_NOT_PRICEABLE"
        );
      }

      if (service.stockQty !== null) {
        if (service.stockQty < reqItem.quantity) {
          throw AppError.conflict(
            `Only ${service.stockQty} left in stock for "${service.name}"`,
            "INSUFFICIENT_STOCK"
          );
        }
        await tx.businessService.update({
          where: { id: service.id },
          data: { stockQty: { decrement: reqItem.quantity } },
        });
      }

      let unitPrice = Number(service.price);
      let resolvedVariant: string | null = null;
      if (reqItem.variantName && Array.isArray(service.variants)) {
        const match = (service.variants as unknown as VariantOption[]).find(
          (v) => v.name.toLowerCase() === reqItem.variantName!.toLowerCase()
        );
        if (match) {
          unitPrice += Number(match.priceDelta || 0);
          resolvedVariant = match.name;
        }
      }

      const appliedAddons: string[] = [];
      if (Array.isArray(reqItem.addonNames) && Array.isArray(service.addons)) {
        const availableAddons = service.addons as unknown as AddonOption[];
        for (const reqAddon of reqItem.addonNames) {
          const found = availableAddons.find(
            (a) => a.name.toLowerCase() === reqAddon.toLowerCase()
          );
          if (found) {
            unitPrice += Number(found.price || 0);
            appliedAddons.push(`${found.name} (+₹${found.price})`);
          }
        }
      }

      if (unitPrice < 0) unitPrice = 0;
      const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;
      subtotal += lineTotal;

      linePayloads.push({
        serviceId: service.id,
        itemName: service.name,
        unitPrice,
        quantity: reqItem.quantity,
        variantName: resolvedVariant,
        addonsSummary: appliedAddons.length > 0 ? appliedAddons.join(", ") : null,
        lineTotal,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    let discountAmount = 0;
    let appliedPromoCode: string | null = null;
    let matchedClaimToMark: { id: string; campaignId: string } | null = null;

    if (input.promoCode?.trim()) {
      const codeUpper = input.promoCode.trim().toUpperCase();
      const now = new Date();
      const claimMatch = await tx.couponClaim.findUnique({
        where: { claimCode: codeUpper },
        include: { campaign: true },
      });

      const campaign =
        claimMatch?.campaign ??
        (await tx.promotionCampaign.findUnique({ where: { couponCode: codeUpper } }));

      if (
        !campaign ||
        campaign.businessId !== input.businessId ||
        (campaign.status !== "APPROVED" && campaign.status !== "ACTIVE") ||
        now < campaign.startDate ||
        now > campaign.endDate
      ) {
        throw AppError.badRequest(
          "Promo or voucher code is invalid or expired for this merchant",
          "INVALID_PROMO_CODE"
        );
      }

      if (claimMatch && (claimMatch.userId !== customerId || claimMatch.isRedeemed)) {
        throw AppError.conflict("Claim code cannot be reused", "PROMO_ALREADY_REDEEMED");
      }

      if (campaign.minOrderAmount !== null && subtotal < Number(campaign.minOrderAmount)) {
        throw AppError.badRequest(
          `Minimum order subtotal of ₹${Number(campaign.minOrderAmount)} is required for this promo`,
          "MIN_ORDER_NOT_MET"
        );
      }

      if (campaign.discountPercent) {
        discountAmount = Math.round(((subtotal * campaign.discountPercent) / 100) * 100) / 100;
      } else if (campaign.discountFlat) {
        discountAmount = Number(campaign.discountFlat);
      }
      if (discountAmount > subtotal) discountAmount = subtotal;
      appliedPromoCode = campaign.couponCode || codeUpper;

      const claimedRow =
        claimMatch ??
        (await tx.couponClaim.upsert({
          where: { campaignId_userId: { campaignId: campaign.id, userId: customerId } },
          update: {},
          create: {
            campaignId: campaign.id,
            userId: customerId,
            claimCode: `${codeUpper}-${customerId.slice(0, 6).toUpperCase()}`,
          },
        }));

      if (claimedRow.isRedeemed) {
        throw AppError.conflict("You have already redeemed this promotion", "PROMO_ALREADY_REDEEMED");
      }
      matchedClaimToMark = { id: claimedRow.id, campaignId: campaign.id };
    }

    const totalAmount = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
    const orderNumber = `SD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const createdOrder = await tx.consumerOrder.create({
      data: {
        orderNumber,
        customerId,
        businessId: input.businessId,
        branchId: input.branchId ?? null,
        fulfilmentType: input.fulfilmentType as ConsumerFulfilmentType,
        status: ConsumerOrderStatus.PENDING,
        paymentMethod: input.paymentMethod,
        paymentStatus: PaymentStatus.PENDING,
        deliveryAddress: input.deliveryAddress?.trim() || null,
        customerPhone: input.customerPhone?.trim() || null,
        notes: input.notes?.trim() || null,
        subtotal,
        discountAmount,
        totalAmount,
        promoCode: appliedPromoCode,
        items: {
          create: linePayloads,
        },
      },
      include: {
        items: true,
        business: { select: { id: true, name: true, city: true, area: true, phone: true } },
      },
    });

    if (matchedClaimToMark) {
      await tx.couponClaim.update({
        where: { id: matchedClaimToMark.id },
        data: { isRedeemed: true, redeemedAt: new Date() },
      });
      await tx.couponRedemption.create({
        data: {
          campaignId: matchedClaimToMark.campaignId,
          claimId: matchedClaimToMark.id,
          userId: customerId,
          businessId: input.businessId,
          orderId: createdOrder.id,
          discountApplied: discountAmount,
          redeemedById: customerId,
        },
      });
    }

    return createdOrder;
  });

  await recordAuditLog({
    actorId: customerId,
    action: "CONSUMER_ORDER_PLACED",
    targetType: "ConsumerOrder",
    targetId: order.id,
    metadata: { businessId: input.businessId, totalAmount: Number(order.totalAmount) },
    ipAddress,
  });

  await notifyUser({
    userId: business.ownerId,
    title: `New Consumer Order #${order.orderNumber}`,
    message: `${order.fulfilmentType} order received for ${business.name} — ₹${Number(order.totalAmount).toLocaleString("en-IN")}.`,
    category: "ORDER",
    linkHref: "/merchant",
  });

  return order;
}

export async function listMyConsumerOrders(customerId: string) {
  return prisma.consumerOrder.findMany({
    where: { customerId },
    include: {
      items: true,
      business: { select: { id: true, name: true, city: true, area: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listBusinessOrders(
  businessId: string,
  userId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roles, "orders");

  return prisma.consumerOrder.findMany({
    where: { businessId },
    include: {
      items: true,
      customer: { select: { id: true, fullName: true, email: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateConsumerOrderStatus(
  orderId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateOrderStatusSchema>,
  ipAddress?: string
) {
  const existing = await prisma.consumerOrder.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!existing) throw AppError.notFound("Order not found");

  const isCustomerCancelling =
    existing.customerId === actorId && input.status === "CANCELLED";

  if (isCustomerCancelling) {
    if (existing.status !== "PENDING" && existing.status !== "ACCEPTED") {
      throw AppError.badRequest(
        "Orders already being prepared or dispatched cannot be self-cancelled",
        "CANCEL_WINDOW_PASSED"
      );
    }
  } else {
    await assertOwnershipOrAdmin(existing.businessId, actorId, roles, "orders");
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.status === "CANCELLED" && existing.status !== "CANCELLED") {
      // Restore stock quantities atomically when an active order cancels
      for (const line of existing.items) {
        if (line.serviceId) {
          const svc = await tx.businessService.findUnique({ where: { id: line.serviceId } });
          if (svc && svc.stockQty !== null) {
            await tx.businessService.update({
              where: { id: svc.id },
              data: { stockQty: { increment: line.quantity } },
            });
          }
        }
      }
    }

    return tx.consumerOrder.update({
      where: { id: orderId },
      data: {
        status: input.status as ConsumerOrderStatus,
        cancellationReason: input.cancellationReason?.trim() || null,
        ...(input.status === "COMPLETED" && existing.paymentStatus === "PENDING"
          ? { paymentStatus: PaymentStatus.PAID_COD }
          : {}),
      },
      include: {
        items: true,
        business: { select: { id: true, name: true, city: true, area: true } },
      },
    });
  });

  await recordAuditLog({
    actorId,
    action: "CONSUMER_ORDER_STATUS_UPDATED",
    targetType: "ConsumerOrder",
    targetId: orderId,
    metadata: { status: input.status },
    ipAddress,
  });

  await notifyUser({
    userId: existing.customerId,
    title: `Order #${updated.orderNumber}: ${updated.status}`,
    message: `Your order at ${updated.business.name} is now ${updated.status}.`,
    category: "ORDER",
    linkHref: "/orders",
  });

  return updated;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const BOOKING_SLOT_CAPACITY = 4;

const DAY_NAMES: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

function getIstParts(date: Date) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const dayOfWeek = DAY_NAMES[ist.getUTCDay()];
  const hh = ist.getUTCHours();
  const mm = ist.getUTCMinutes();
  const timeStr = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  const slotStartUtcMs =
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), hh, 0, 0, 0) -
    IST_OFFSET_MS;
  return {
    dayOfWeek,
    timeStr,
    hour: hh,
    slotStart: new Date(slotStartUtcMs),
    slotEnd: new Date(slotStartUtcMs + 3_600_000),
  };
}

export async function getBookingAvailability(businessId: string, dateStr?: string) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { hours: true },
  });
  if (
    !business ||
    !business.isActive ||
    business.verificationStatus !== VerificationStatus.VERIFIED
  ) {
    throw AppError.notFound("Verified business not found");
  }
  if (!business.supportsBookings) {
    throw AppError.badRequest(
      "This business has not enabled online reservations or appointment bookings",
      "BOOKINGS_DISABLED"
    );
  }

  const fallbackTomorrow = new Date(Date.now() + 86_400_000 + IST_OFFSET_MS);
  const targetYmd =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())
      ? dateStr.trim()
      : `${fallbackTomorrow.getUTCFullYear()}-${String(fallbackTomorrow.getUTCMonth() + 1).padStart(2, "0")}-${String(fallbackTomorrow.getUTCDate()).padStart(2, "0")}`;

  const dayStartUtc = new Date(`${targetYmd}T00:00:00.000+05:30`);
  if (Number.isNaN(dayStartUtc.getTime())) {
    throw AppError.badRequest("Invalid date parameter (expected YYYY-MM-DD)", "INVALID_DATE");
  }
  const dayEndUtc = new Date(dayStartUtc.getTime() + 86_400_000);
  const { dayOfWeek } = getIstParts(dayStartUtc);

  const hoursConfigured = business.hours.length > 0;
  const dayHours = business.hours.find((h) => h.dayOfWeek === dayOfWeek);
  const isClosed = hoursConfigured ? !dayHours || dayHours.isClosed : false;
  const openTime = dayHours?.openTime ?? "10:00";
  const closeTime = dayHours?.closeTime ?? "20:00";

  const activeBookings = await prisma.bookingRequest.findMany({
    where: {
      businessId,
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
      bookingDate: { gte: dayStartUtc, lt: dayEndUtc },
    },
    select: { bookingDate: true },
  });

  const bookedPerHour = new Map<number, number>();
  for (const row of activeBookings) {
    const { hour } = getIstParts(row.bookingDate);
    bookedPerHour.set(hour, (bookedPerHour.get(hour) ?? 0) + 1);
  }

  const openHour = Number.parseInt(openTime.split(":")[0] || "10", 10);
  const closeHourRaw = Number.parseInt(closeTime.split(":")[0] || "20", 10);
  const closeMinute = Number.parseInt(closeTime.split(":")[1] || "0", 10);
  const lastHourExclusive = closeMinute > 0 ? closeHourRaw + 1 : closeHourRaw;

  const slots: Array<{
    time: string;
    booked: number;
    available: number;
    capacity: number;
    isOpen: boolean;
  }> = [];

  if (!isClosed) {
    const nowMs = Date.now();
    for (let h = openHour; h < lastHourExclusive && h < 24; h++) {
      const timeLabel = `${String(h).padStart(2, "0")}:00`;
      if (timeLabel < openTime || timeLabel >= closeTime) continue;
      const slotInstant = new Date(`${targetYmd}T${timeLabel}:00.000+05:30`);
      const booked = bookedPerHour.get(h) ?? 0;
      const available = Math.max(0, BOOKING_SLOT_CAPACITY - booked);
      const isFuture = slotInstant.getTime() > nowMs + 5 * 60_000;
      slots.push({
        time: timeLabel,
        booked,
        available,
        capacity: BOOKING_SLOT_CAPACITY,
        isOpen: isFuture && available > 0,
      });
    }
  }

  return {
    date: targetYmd,
    dayOfWeek,
    isClosed,
    hoursConfigured,
    openTime,
    closeTime,
    slotCapacity: BOOKING_SLOT_CAPACITY,
    slots,
  };
}

export async function createBookingRequest(
  businessId: string,
  userId: string,
  input: z.infer<typeof createBookingSchema>,
  ipAddress?: string
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { hours: true },
  });
  if (
    !business ||
    !business.isActive ||
    business.verificationStatus !== VerificationStatus.VERIFIED
  ) {
    throw AppError.notFound("Verified business not found");
  }
  if (!business.supportsBookings) {
    throw AppError.badRequest(
      "This business has not enabled online reservations or appointment bookings",
      "BOOKINGS_DISABLED"
    );
  }

  const requestedDate = new Date(input.bookingDate);
  if (Number.isNaN(requestedDate.getTime()) || requestedDate.getTime() < Date.now() - 60_000) {
    throw AppError.badRequest("Booking date and time must be in the future", "BOOKING_IN_PAST");
  }

  const { dayOfWeek, timeStr, slotStart, slotEnd } = getIstParts(requestedDate);
  if (business.hours.length > 0) {
    const dayHours = business.hours.find((h) => h.dayOfWeek === dayOfWeek);
    if (!dayHours || dayHours.isClosed) {
      throw AppError.badRequest(
        `This business is closed on ${dayOfWeek.charAt(0) + dayOfWeek.slice(1).toLowerCase()}`,
        "BUSINESS_CLOSED_DAY"
      );
    }
    if (timeStr < dayHours.openTime || timeStr >= dayHours.closeTime) {
      throw AppError.badRequest(
        `Requested time (${timeStr} IST) is outside operating hours (${dayHours.openTime} – ${dayHours.closeTime})`,
        "OUTSIDE_OPERATING_HOURS"
      );
    }
  }

  const booking = await prisma.$transaction(async (tx) => {
    const slotCount = await tx.bookingRequest.count({
      where: {
        businessId,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        bookingDate: { gte: slotStart, lt: slotEnd },
      },
    });
    if (slotCount >= BOOKING_SLOT_CAPACITY) {
      throw AppError.conflict(
        "The selected time slot is fully booked. Please select another available slot.",
        "BOOKING_SLOT_FULL"
      );
    }

    const userOverlap = await tx.bookingRequest.findFirst({
      where: {
        businessId,
        userId,
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        bookingDate: {
          gte: new Date(requestedDate.getTime() - 1_800_000),
          lte: new Date(requestedDate.getTime() + 1_800_000),
        },
      },
      select: { id: true },
    });
    if (userOverlap) {
      throw AppError.conflict(
        "You already have an active booking request near this time slot.",
        "DUPLICATE_BOOKING_SLOT"
      );
    }

    return tx.bookingRequest.create({
      data: {
        businessId,
        userId,
        bookingType: input.bookingType,
        bookingDate: requestedDate,
        partySize: input.partySize,
        customerPhone: input.customerPhone,
        notes: input.notes?.trim() || null,
      },
      include: {
        business: { select: { id: true, name: true, city: true, area: true } },
      },
    });
  });

  await recordAuditLog({
    actorId: userId,
    action: "BOOKING_REQUESTED",
    targetType: "BookingRequest",
    targetId: booking.id,
    metadata: { businessId, bookingType: input.bookingType },
    ipAddress,
  });

  return booking;
}

export async function listMyBookings(userId: string) {
  return prisma.bookingRequest.findMany({
    where: { userId },
    include: {
      business: { select: { id: true, name: true, city: true, area: true, phone: true } },
    },
    orderBy: { bookingDate: "asc" },
  });
}

export async function listBusinessBookings(
  businessId: string,
  userId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  return prisma.bookingRequest.findMany({
    where: { businessId },
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
    },
    orderBy: { bookingDate: "asc" },
  });
}

export async function updateBookingStatus(
  bookingId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateBookingStatusSchema>,
  ipAddress?: string
) {
  const existing = await prisma.bookingRequest.findUnique({ where: { id: bookingId } });
  if (!existing) throw AppError.notFound("Booking request not found");

  const isSelfCancel = existing.userId === actorId && input.status === "CANCELLED";
  if (!isSelfCancel) {
    await assertOwnershipOrAdmin(existing.businessId, actorId, roles);
  }

  const updated = await prisma.bookingRequest.update({
    where: { id: bookingId },
    data: {
      status: input.status as BookingStatus,
      merchantNote: input.merchantNote?.trim() || null,
    },
  });

  await recordAuditLog({
    actorId,
    action: "BOOKING_STATUS_UPDATED",
    targetType: "BookingRequest",
    targetId: bookingId,
    metadata: { status: input.status },
    ipAddress,
  });

  await notifyUser({
    userId: existing.userId,
    title: `Booking Request: ${updated.status}`,
    message: input.merchantNote
      ? `Merchant updated your booking: "${input.merchantNote}"`
      : `Your ${existing.bookingType.toLowerCase()} booking status is now ${updated.status}.`,
    category: "BOOKING",
    linkHref: "/orders",
  });

  return updated;
}
