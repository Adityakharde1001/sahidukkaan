import { z } from "zod";
import {
  ConsumerOrderStatus,
  DeliveryAssignmentStatus,
  PaymentStatus,
  Role,
  VerificationStatus,
  WholesaleOrderStatus,
  prisma,
} from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

export const registerPartnerSchema = z.object({
  vehicleType: z.string().trim().min(2).max(80).default("Two-Wheeler"),
  vehicleNumber: z.string().trim().max(30).optional(),
  licenseNumber: z.string().trim().max(40).optional(),
  operatingCity: z.string().trim().min(2).max(100).default("Shrirampur"),
});

export const verifyPartnerSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
});

export const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

export const updateAssignmentStatusSchema = z.object({
  status: z.enum(["PICKED_UP", "IN_TRANSIT", "DELIVERED", "ISSUE_REPORTED"]),
  proofOfDeliveryNote: z.string().trim().max(300).optional(),
});

export const createDeliveryIssueSchema = z.object({
  assignmentId: z.string().uuid().optional(),
  summary: z.string().trim().min(4).max(500),
});

async function requireVerifiedPartner(userId: string) {
  const partner = await prisma.deliveryPartnerProfile.findUnique({ where: { userId } });
  if (!partner) {
    throw AppError.forbidden("Register as a delivery partner first", "PARTNER_PROFILE_MISSING");
  }
  if (partner.verificationStatus !== VerificationStatus.VERIFIED) {
    throw AppError.forbidden(
      "Delivery partner verification is pending Admin approval",
      "PARTNER_NOT_VERIFIED"
    );
  }
  return partner;
}

export async function registerDeliveryPartner(
  userId: string,
  input: z.infer<typeof registerPartnerSchema>,
  ipAddress?: string
) {
  const profile = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { roles: true } });
    if (user && !user.roles.includes(Role.DELIVERY_PARTNER)) {
      await tx.user.update({
        where: { id: userId },
        data: { roles: { push: Role.DELIVERY_PARTNER } },
      });
    }

    return tx.deliveryPartnerProfile.upsert({
      where: { userId },
      update: {
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber?.trim() || null,
        licenseNumber: input.licenseNumber?.trim() || null,
        operatingCity: input.operatingCity,
      },
      create: {
        userId,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber?.trim() || null,
        licenseNumber: input.licenseNumber?.trim() || null,
        operatingCity: input.operatingCity,
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
      },
    });
  });

  await recordAuditLog({
    actorId: userId,
    action: "DELIVERY_PARTNER_REGISTERED",
    targetType: "DeliveryPartnerProfile",
    targetId: profile.id,
    metadata: { operatingCity: input.operatingCity },
    ipAddress,
  });

  return profile;
}

export async function getMyPartnerProfile(userId: string) {
  return prisma.deliveryPartnerProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
    },
  });
}

export async function setPartnerAvailability(userId: string, isAvailable: boolean) {
  const partner = await requireVerifiedPartner(userId);
  return prisma.deliveryPartnerProfile.update({
    where: { id: partner.id },
    data: { isAvailable },
  });
}

export async function dispatchConsumerOrderToPool(
  businessId: string,
  orderId: string,
  actorId: string,
  roles: Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "orders");

  const order = await prisma.consumerOrder.findFirst({
    where: { id: orderId, businessId },
    include: { business: true, deliveryAssignment: true },
  });
  if (!order) throw AppError.notFound("Order not found for this business");
  if (order.fulfilmentType !== "DELIVERY") {
    throw AppError.badRequest(
      "Only local DELIVERY orders can be dispatched to the delivery pool",
      "NOT_DELIVERY_ORDER"
    );
  }
  if (order.deliveryAssignment) {
    throw AppError.conflict("Order has already been dispatched", "ALREADY_DISPATCHED");
  }

  const assignment = await prisma.deliveryAssignment.create({
    data: {
      orderType: "CONSUMER_ORDER",
      consumerOrderId: order.id,
      businessId,
      pickupAddress: `${order.business.name}, ${order.business.address}, ${order.business.area}, ${order.business.city}`,
      dropAddress: order.deliveryAddress || "Address on file",
      customerPhone: order.customerPhone || null,
      status: DeliveryAssignmentStatus.OFFERED,
    },
  });

  await recordAuditLog({
    actorId,
    action: "DELIVERY_ASSIGNMENT_DISPATCHED",
    targetType: "DeliveryAssignment",
    targetId: assignment.id,
    metadata: { orderId, businessId },
    ipAddress,
  });

  return assignment;
}

export async function listAvailableAssignments(userId: string) {
  const partner = await requireVerifiedPartner(userId);

  // Scoped privacy rule: mask exact street dropAddress and customer phone until explicitly accepted!
  const rows = await prisma.deliveryAssignment.findMany({
    where: {
      status: DeliveryAssignmentStatus.OFFERED,
      partnerId: null,
      business: { city: { equals: partner.operatingCity, mode: "insensitive" } },
    },
    select: {
      id: true,
      orderType: true,
      businessId: true,
      pickupAddress: true,
      status: true,
      createdAt: true,
      business: { select: { id: true, name: true, area: true, city: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return rows;
}

export async function acceptAssignment(assignmentId: string, userId: string, ipAddress?: string) {
  const partner = await requireVerifiedPartner(userId);

  const claimedCount = await prisma.deliveryAssignment.updateMany({
    where: {
      id: assignmentId,
      status: DeliveryAssignmentStatus.OFFERED,
      partnerId: null,
    },
    data: {
      partnerId: partner.id,
      status: DeliveryAssignmentStatus.ACCEPTED,
      acceptedAt: new Date(),
    },
  });

  if (claimedCount.count === 0) {
    throw AppError.conflict("Assignment is no longer available", "ASSIGNMENT_TAKEN");
  }

  const assignment = await prisma.deliveryAssignment.findUnique({
    where: { id: assignmentId },
    include: {
      business: { select: { id: true, name: true, phone: true, area: true, city: true } },
      consumerOrder: { select: { id: true, orderNumber: true, totalAmount: true, paymentMethod: true } },
    },
  });

  await recordAuditLog({
    actorId: userId,
    action: "DELIVERY_ASSIGNMENT_ACCEPTED",
    targetType: "DeliveryAssignment",
    targetId: assignmentId,
    metadata: { partnerId: partner.id },
    ipAddress,
  });

  return assignment;
}

export async function listMyAssignments(userId: string) {
  const partner = await prisma.deliveryPartnerProfile.findUnique({ where: { userId } });
  if (!partner) return [];

  return prisma.deliveryAssignment.findMany({
    where: { partnerId: partner.id },
    include: {
      business: { select: { id: true, name: true, phone: true, area: true, city: true } },
      consumerOrder: { select: { id: true, orderNumber: true, totalAmount: true, paymentMethod: true, status: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function updateAssignmentProgress(
  assignmentId: string,
  userId: string,
  input: z.infer<typeof updateAssignmentStatusSchema>,
  ipAddress?: string
) {
  const partner = await requireVerifiedPartner(userId);
  const existing = await prisma.deliveryAssignment.findUnique({
    where: { id: assignmentId },
  });

  if (!existing || existing.partnerId !== partner.id) {
    throw AppError.forbidden("You are not authorized for this delivery assignment");
  }

  if (input.status === "DELIVERED" && !input.proofOfDeliveryNote?.trim()) {
    throw AppError.badRequest(
      "Proof of delivery note or recipient confirmation is required to complete delivery",
      "POD_REQUIRED"
    );
  }

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.deliveryAssignment.update({
      where: { id: assignmentId },
      data: {
        status: input.status as DeliveryAssignmentStatus,
        ...(input.status === "PICKED_UP" && !existing.pickedUpAt ? { pickedUpAt: now } : {}),
        ...(input.status === "DELIVERED"
          ? {
              deliveredAt: now,
              proofOfDeliveryNote: input.proofOfDeliveryNote?.trim(),
            }
          : {}),
      },
      include: {
        consumerOrder: true,
        business: { select: { id: true, name: true } },
      },
    });

    if (existing.consumerOrderId) {
      if (input.status === "PICKED_UP" || input.status === "IN_TRANSIT") {
        await tx.consumerOrder.update({
          where: { id: existing.consumerOrderId },
          data: { status: ConsumerOrderStatus.DISPATCHED },
        });
      } else if (input.status === "DELIVERED") {
        await tx.consumerOrder.update({
          where: { id: existing.consumerOrderId },
          data: {
            status: ConsumerOrderStatus.COMPLETED,
            paymentStatus: PaymentStatus.PAID_COD,
          },
        });
      }
    }

    if (existing.wholesaleOrderId) {
      if (input.status === "PICKED_UP" || input.status === "IN_TRANSIT") {
        await tx.wholesaleOrder.update({
          where: { id: existing.wholesaleOrderId },
          data: { status: WholesaleOrderStatus.DISPATCHED },
        });
      } else if (input.status === "DELIVERED") {
        await tx.wholesaleOrder.update({
          where: { id: existing.wholesaleOrderId },
          data: { status: WholesaleOrderStatus.DELIVERED },
        });
      }
    }

    return row;
  });

  await recordAuditLog({
    actorId: userId,
    action: "DELIVERY_STATUS_UPDATED",
    targetType: "DeliveryAssignment",
    targetId: assignmentId,
    metadata: { status: input.status },
    ipAddress,
  });

  return updated;
}

export async function reportDeliveryIssue(
  userId: string,
  input: z.infer<typeof createDeliveryIssueSchema>
) {
  const partner = await prisma.deliveryPartnerProfile.findUnique({ where: { userId } });
  if (!partner) {
    throw AppError.forbidden("Register as a delivery partner before reporting route issues");
  }

  return prisma.deliveryIssue.create({
    data: {
      partnerId: partner.id,
      assignmentId: input.assignmentId ?? null,
      summary: input.summary,
    },
  });
}

export async function listMyDeliveryIssues(userId: string) {
  const partner = await prisma.deliveryPartnerProfile.findUnique({ where: { userId } });
  if (!partner) return [];
  return prisma.deliveryIssue.findMany({
    where: { partnerId: partner.id },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAdminDeliveryOverview() {
  const [partners, assignments, issues] = await Promise.all([
    prisma.deliveryPartnerProfile.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        _count: { select: { assignments: true, issues: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.deliveryAssignment.findMany({
      include: {
        business: { select: { id: true, name: true, city: true } },
        partner: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.deliveryIssue.findMany({
      include: {
        partner: { include: { user: { select: { fullName: true, email: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return { partners, assignments, issues };
}

export async function verifyDeliveryPartner(
  partnerId: string,
  adminId: string,
  status: "VERIFIED" | "REJECTED",
  ipAddress?: string
) {
  const existing = await prisma.deliveryPartnerProfile.findUnique({ where: { id: partnerId } });
  if (!existing) throw AppError.notFound("Delivery partner not found");

  const updated = await prisma.deliveryPartnerProfile.update({
    where: { id: partnerId },
    data: {
      verificationStatus: status as VerificationStatus,
      isAvailable: status === "VERIFIED",
      verifiedAt: status === "VERIFIED" ? new Date() : null,
    },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
    },
  });

  await recordAuditLog({
    actorId: adminId,
    action: "DELIVERY_PARTNER_VERIFIED",
    targetType: "DeliveryPartnerProfile",
    targetId: partnerId,
    metadata: { status },
    ipAddress,
  });

  return updated;
}

