import { z } from "zod";
import {
  DisputeStatus,
  QuotationStatus,
  Role,
  VerificationStatus,
  WholesaleOrderStatus,
  prisma,
} from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

export const onboardSupplierSchema = z.object({
  businessId: z.string().uuid(),
  gstNumber: z.string().trim().min(5).max(25).optional(),
  deliveryCoverage: z.string().trim().min(2).max(200).default("Shrirampur & Nearby Talukas"),
  tradeTerms: z.string().trim().min(2).max(200).default("Net 7 Days / Bank Transfer / UPI"),
  minOrderValue: z.coerce.number().min(0).max(5000000).optional(),
});

export const verifySupplierSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
});

export const createWholesaleProductSchema = z.object({
  businessId: z.string().uuid(),
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(60),
  brand: z.string().trim().max(80).optional(),
  categoryName: z.string().trim().min(2).max(80).default("General Wholesale"),
  unit: z.string().trim().min(1).max(40).default("Kg / Carton"),
  packSize: z.string().trim().min(1).max(60).default("25 Kg"),
  wholesalePrice: z.coerce.number().positive().max(10000000),
  moq: z.coerce.number().int().min(1).max(100000).default(1),
  bulkTiers: z
    .array(
      z.object({
        minQty: z.coerce.number().int().min(2),
        discountPercent: z.coerce.number().min(1).max(80),
      })
    )
    .max(5)
    .optional(),
  stockStatus: z.enum(["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"]).default("IN_STOCK"),
  gstRatePercent: z.coerce.number().int().min(0).max(28).default(5),
});

export const updateWholesaleProductSchema = createWholesaleProductSchema
  .omit({ businessId: true, sku: true })
  .partial()
  .extend({ isActive: z.boolean().optional() });

export const createRfqSchema = z.object({
  productId: z.string().uuid(),
  buyerBusinessId: z.string().uuid().optional(),
  requestedQty: z.coerce.number().int().min(1),
  targetUnitPrice: z.coerce.number().positive().optional(),
  deliveryAddress: z.string().trim().min(4).max(400).optional(),
  message: z.string().trim().min(2).max(800),
});

export const negotiateRfqSchema = z.object({
  message: z.string().trim().min(2).max(800),
  proposedUnitPrice: z.coerce.number().positive().optional(),
});

export const decideRfqSchema = z.object({
  decision: z.enum(["ACCEPT", "DECLINE"]),
  deliveryAddress: z.string().trim().min(4).max(400).optional(),
});

export const updateWholesaleOrderSchema = z.object({
  status: z.enum(["CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED"]).optional(),
  paymentReconciled: z.boolean().optional(),
});

export const createDisputeSchema = z.object({
  targetType: z.enum(["WHOLESALE_ORDER", "CONSUMER_ORDER"]),
  wholesaleOrderId: z.string().uuid().optional(),
  consumerOrderId: z.string().uuid().optional(),
  reason: z.string().trim().min(3).max(150),
  details: z.string().trim().min(5).max(1500),
});

export const resolveDisputeSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "RESOLVED", "CLOSED"]),
  resolutionNote: z.string().trim().min(3).max(1000),
});

export async function onboardSupplier(
  actorId: string,
  roles: Role[],
  input: z.infer<typeof onboardSupplierSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(input.businessId, actorId, roles);

  const result = await prisma.$transaction(async (tx) => {
    await tx.business.update({
      where: { id: input.businessId },
      data: {
        supportsWholesale: true,
        ...(input.gstNumber ? { gstNumber: input.gstNumber.toUpperCase() } : {}),
      },
    });

    const user = await tx.user.findUnique({ where: { id: actorId }, select: { roles: true } });
    if (user && !user.roles.includes(Role.SUPPLIER)) {
      await tx.user.update({
        where: { id: actorId },
        data: { roles: { push: Role.SUPPLIER } },
      });
    }

    return tx.supplierProfile.upsert({
      where: { businessId: input.businessId },
      update: {
        gstNumber: input.gstNumber?.toUpperCase() || undefined,
        deliveryCoverage: input.deliveryCoverage,
        tradeTerms: input.tradeTerms,
        minOrderValue: input.minOrderValue ?? null,
      },
      create: {
        businessId: input.businessId,
        gstNumber: input.gstNumber?.toUpperCase() || null,
        deliveryCoverage: input.deliveryCoverage,
        tradeTerms: input.tradeTerms,
        minOrderValue: input.minOrderValue ?? null,
      },
      include: {
        business: { select: { id: true, name: true, city: true, area: true, verificationStatus: true } },
      },
    });
  });

  await recordAuditLog({
    actorId,
    action: "SUPPLIER_ONBOARDED",
    targetType: "SupplierProfile",
    targetId: result.id,
    metadata: { businessId: input.businessId },
    ipAddress,
  });

  return result;
}

export async function listVerifiedSuppliers(filters: { city?: string; search?: string }) {
  const q = filters.search?.trim();
  const city = filters.city?.trim();

  return prisma.supplierProfile.findMany({
    where: {
      verificationStatus: VerificationStatus.VERIFIED,
      business: {
        isActive: true,
        verificationStatus: VerificationStatus.VERIFIED,
        ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { area: { contains: q, mode: "insensitive" } },
                { wholesaleProducts: { some: { isActive: true, name: { contains: q, mode: "insensitive" } } } },
              ],
            }
          : {}),
      },
    },
    include: {
      business: {
        select: {
          id: true,
          name: true,
          city: true,
          area: true,
          phone: true,
          avgRating: true,
          reviewCount: true,
          gstNumber: true,
          _count: { select: { wholesaleProducts: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function listAdminSuppliers() {
  return prisma.supplierProfile.findMany({
    include: {
      business: {
        select: {
          id: true,
          name: true,
          city: true,
          area: true,
          gstNumber: true,
          verificationStatus: true,
          owner: { select: { fullName: true, email: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function verifySupplierProfile(
  businessId: string,
  adminId: string,
  status: "VERIFIED" | "REJECTED",
  ipAddress?: string
) {
  const existing = await prisma.supplierProfile.findUnique({ where: { businessId } });
  if (!existing) throw AppError.notFound("Supplier profile not found");

  const updated = await prisma.supplierProfile.update({
    where: { businessId },
    data: {
      verificationStatus: status as VerificationStatus,
      verifiedAt: status === "VERIFIED" ? new Date() : null,
    },
    include: {
      business: { select: { id: true, name: true, city: true } },
    },
  });

  await recordAuditLog({
    actorId: adminId,
    action: "SUPPLIER_VERIFICATION_UPDATED",
    targetType: "SupplierProfile",
    targetId: updated.id,
    metadata: { businessId, status },
    ipAddress,
  });

  return updated;
}

export async function createWholesaleProduct(
  actorId: string,
  roles: Role[],
  input: z.infer<typeof createWholesaleProductSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(input.businessId, actorId, roles, "catalogue");

  const skuUpper = input.sku.trim().toUpperCase();
  const dup = await prisma.wholesaleProduct.findUnique({
    where: { businessId_sku: { businessId: input.businessId, sku: skuUpper } },
  });
  if (dup) {
    throw AppError.conflict(`SKU "${skuUpper}" already exists for this business`, "SKU_EXISTS");
  }

  const product = await prisma.wholesaleProduct.create({
    data: {
      businessId: input.businessId,
      name: input.name,
      sku: skuUpper,
      brand: input.brand?.trim() || null,
      categoryName: input.categoryName,
      unit: input.unit,
      packSize: input.packSize,
      wholesalePrice: input.wholesalePrice,
      moq: input.moq,
      bulkTiers: input.bulkTiers ?? undefined,
      stockStatus: input.stockStatus,
      gstRatePercent: input.gstRatePercent,
    },
    include: {
      business: { select: { id: true, name: true, city: true, area: true } },
    },
  });

  await recordAuditLog({
    actorId,
    action: "WHOLESALE_SKU_CREATED",
    targetType: "WholesaleProduct",
    targetId: product.id,
    metadata: { sku: skuUpper, businessId: input.businessId },
    ipAddress,
  });

  return product;
}

export async function listWholesaleProducts(filters: {
  search?: string;
  businessId?: string;
  categoryName?: string;
}) {
  const q = filters.search?.trim();

  return prisma.wholesaleProduct.findMany({
    where: {
      isActive: true,
      ...(filters.businessId ? { businessId: filters.businessId } : {}),
      ...(filters.categoryName
        ? { categoryName: { contains: filters.categoryName, mode: "insensitive" } }
        : {}),
      business: {
        isActive: true,
        verificationStatus: VerificationStatus.VERIFIED,
        supplierProfile: { verificationStatus: VerificationStatus.VERIFIED },
      },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
              { brand: { contains: q, mode: "insensitive" } },
              { business: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      business: {
        select: {
          id: true,
          name: true,
          city: true,
          area: true,
          supplierProfile: {
            select: { tradeTerms: true, deliveryCoverage: true, verificationStatus: true },
          },
        },
      },
    },
    orderBy: { wholesalePrice: "asc" },
    take: 60,
  });
}

export async function updateWholesaleProduct(
  productId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateWholesaleProductSchema>
) {
  const existing = await prisma.wholesaleProduct.findUnique({ where: { id: productId } });
  if (!existing) throw AppError.notFound("Wholesale SKU not found");

  await assertOwnershipOrAdmin(existing.businessId, actorId, roles, "catalogue");

  return prisma.wholesaleProduct.update({
    where: { id: productId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.categoryName !== undefined ? { categoryName: input.categoryName } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.packSize !== undefined ? { packSize: input.packSize } : {}),
      ...(input.wholesalePrice !== undefined ? { wholesalePrice: input.wholesalePrice } : {}),
      ...(input.moq !== undefined ? { moq: input.moq } : {}),
      ...(input.bulkTiers !== undefined ? { bulkTiers: input.bulkTiers } : {}),
      ...(input.stockStatus !== undefined ? { stockStatus: input.stockStatus } : {}),
      ...(input.gstRatePercent !== undefined ? { gstRatePercent: input.gstRatePercent } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function createQuotationRequest(
  buyerId: string,
  input: z.infer<typeof createRfqSchema>,
  ipAddress?: string
) {
  const product = await prisma.wholesaleProduct.findUnique({
    where: { id: input.productId },
    include: {
      business: { include: { supplierProfile: true } },
    },
  });

  if (
    !product ||
    !product.isActive ||
    product.business.verificationStatus !== VerificationStatus.VERIFIED ||
    product.business.supplierProfile?.verificationStatus !== VerificationStatus.VERIFIED
  ) {
    throw AppError.notFound("Verified wholesale SKU not found");
  }

  if (input.requestedQty < product.moq) {
    throw AppError.badRequest(
      `Minimum Order Quantity for "${product.name}" is ${product.moq} ${product.unit}`,
      "MOQ_NOT_MET"
    );
  }

  const rfqNumber = `RFQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const rfq = await prisma.quotationRequest.create({
    data: {
      rfqNumber,
      buyerId,
      buyerBusinessId: input.buyerBusinessId ?? null,
      supplierBusinessId: product.businessId,
      productId: product.id,
      requestedQty: input.requestedQty,
      targetUnitPrice: input.targetUnitPrice ?? null,
      quotedUnitPrice: product.wholesalePrice,
      status: QuotationStatus.REQUESTED,
      deliveryAddress: input.deliveryAddress?.trim() || null,
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
      messages: {
        create: {
          senderId: buyerId,
          senderRole: "BUYER",
          message: input.message,
          proposedUnitPrice: input.targetUnitPrice ?? null,
        },
      },
    },
    include: {
      product: true,
      supplier: { select: { id: true, name: true, city: true, area: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  await recordAuditLog({
    actorId: buyerId,
    action: "B2B_RFQ_CREATED",
    targetType: "QuotationRequest",
    targetId: rfq.id,
    metadata: { rfqNumber, supplierBusinessId: product.businessId, qty: input.requestedQty },
    ipAddress,
  });

  return rfq;
}

export async function listMyRfqs(userId: string) {
  const ownedOrManaged = await prisma.business.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId, isActive: true } } }],
    },
    select: { id: true },
  });
  const supplierIds = ownedOrManaged.map((b) => b.id);

  const [asBuyer, asSupplier] = await Promise.all([
    prisma.quotationRequest.findMany({
      where: { buyerId: userId },
      include: {
        product: true,
        supplier: { select: { id: true, name: true, city: true, area: true } },
        messages: { include: { sender: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
        order: { include: { invoice: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    supplierIds.length > 0
      ? prisma.quotationRequest.findMany({
          where: { supplierBusinessId: { in: supplierIds } },
          include: {
            product: true,
            buyer: { select: { id: true, fullName: true, email: true, phone: true } },
            messages: { include: { sender: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
            order: { include: { invoice: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  return { asBuyer, asSupplier };
}

export async function negotiateRfq(
  rfqId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof negotiateRfqSchema>
) {
  const rfq = await prisma.quotationRequest.findUnique({ where: { id: rfqId } });
  if (!rfq) throw AppError.notFound("Quotation request not found");
  if (rfq.status === "ACCEPTED" || rfq.status === "DECLINED" || rfq.status === "EXPIRED") {
    throw AppError.badRequest("This quotation thread is already closed", "RFQ_CLOSED");
  }

  let senderRole: "BUYER" | "SUPPLIER" = "BUYER";
  if (rfq.buyerId !== actorId) {
    await assertOwnershipOrAdmin(rfq.supplierBusinessId, actorId, roles, "orders");
    senderRole = "SUPPLIER";
  }

  const nextStatus =
    senderRole === "SUPPLIER" && rfq.status === "REQUESTED"
      ? QuotationStatus.RESPONDED
      : QuotationStatus.NEGOTIATING;

  return prisma.quotationRequest.update({
    where: { id: rfqId },
    data: {
      status: nextStatus,
      ...(senderRole === "SUPPLIER" && input.proposedUnitPrice !== undefined
        ? { quotedUnitPrice: input.proposedUnitPrice }
        : {}),
      ...(senderRole === "BUYER" && input.proposedUnitPrice !== undefined
        ? { targetUnitPrice: input.proposedUnitPrice }
        : {}),
      messages: {
        create: {
          senderId: actorId,
          senderRole,
          message: input.message,
          proposedUnitPrice: input.proposedUnitPrice ?? null,
        },
      },
    },
    include: {
      product: true,
      supplier: { select: { id: true, name: true, city: true, area: true } },
      messages: { include: { sender: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
}

export async function decideRfq(
  rfqId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof decideRfqSchema>,
  ipAddress?: string
) {
  const rfq = await prisma.quotationRequest.findUnique({
    where: { id: rfqId },
    include: {
      product: true,
      supplier: { include: { supplierProfile: true } },
    },
  });
  if (!rfq) throw AppError.notFound("Quotation request not found");

  if (rfq.buyerId !== actorId) {
    await assertOwnershipOrAdmin(rfq.supplierBusinessId, actorId, roles, "orders");
  }

  if (rfq.status === "ACCEPTED" || rfq.status === "DECLINED") {
    throw AppError.conflict(`Quotation is already ${rfq.status}`, "RFQ_ALREADY_FINALIZED");
  }

  if (input.decision === "DECLINE") {
    const declined = await prisma.quotationRequest.update({
      where: { id: rfqId },
      data: { status: QuotationStatus.DECLINED },
    });
    return { quotation: declined, order: null };
  }

  // Only Buyer (or Admin) confirms final PO commitment from accepted quote
  if (rfq.buyerId !== actorId && !hasAnyRole({ role: roles[0] ?? Role.USER, roles }, Role.ADMIN)) {
    throw AppError.forbidden("Only the requesting retailer or admin can confirm the purchase order");
  }

  const agreedUnitPrice = Number(rfq.quotedUnitPrice ?? rfq.product.wholesalePrice);
  const subtotal = Math.round(agreedUnitPrice * rfq.requestedQty * 100) / 100;
  const gstAmount = Math.round(((subtotal * rfq.product.gstRatePercent) / 100) * 100) / 100;
  const totalAmount = Math.round((subtotal + gstAmount) * 100) / 100;
  const poNumber = `PO-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const invoiceNumber = `INV-B2B-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const result = await prisma.$transaction(async (tx) => {
    const updatedRfq = await tx.quotationRequest.update({
      where: { id: rfqId },
      data: { status: QuotationStatus.ACCEPTED },
    });

    const po = await tx.wholesaleOrder.create({
      data: {
        poNumber,
        quotationId: rfq.id,
        buyerId: rfq.buyerId,
        buyerBusinessId: rfq.buyerBusinessId,
        supplierBusinessId: rfq.supplierBusinessId,
        productId: rfq.productId,
        itemName: `${rfq.product.name} (${rfq.product.packSize})`,
        quantity: rfq.requestedQty,
        agreedUnitPrice,
        subtotal,
        gstAmount,
        totalAmount,
        tradeTerms: rfq.supplier.supplierProfile?.tradeTerms || "Net 7 Days / Bank Transfer",
        deliveryAddress: input.deliveryAddress?.trim() || rfq.deliveryAddress || null,
        status: WholesaleOrderStatus.CONFIRMED,
        invoice: {
          create: {
            invoiceNumber,
            taxableValue: subtotal,
            gstAmount,
            totalAmount,
          },
        },
      },
      include: {
        invoice: true,
        supplier: { select: { id: true, name: true, city: true, area: true, gstNumber: true } },
      },
    });

    return { quotation: updatedRfq, order: po };
  });

  await recordAuditLog({
    actorId,
    action: "B2B_PO_CONFIRMED",
    targetType: "WholesaleOrder",
    targetId: result.order.id,
    metadata: { poNumber, totalAmount },
    ipAddress,
  });

  return result;
}

export async function listMyWholesaleOrders(userId: string) {
  const owned = await prisma.business.findMany({
    where: {
      OR: [{ ownerId: userId }, { members: { some: { userId, isActive: true } } }],
    },
    select: { id: true },
  });
  const supplierIds = owned.map((b) => b.id);

  const [asBuyer, asSupplier] = await Promise.all([
    prisma.wholesaleOrder.findMany({
      where: { buyerId: userId },
      include: {
        invoice: true,
        supplier: { select: { id: true, name: true, city: true, area: true, gstNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    supplierIds.length > 0
      ? prisma.wholesaleOrder.findMany({
          where: { supplierBusinessId: { in: supplierIds } },
          include: {
            invoice: true,
            buyer: { select: { id: true, fullName: true, email: true, phone: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  return { asBuyer, asSupplier };
}

export async function updateWholesaleOrderStatus(
  orderId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateWholesaleOrderSchema>,
  ipAddress?: string
) {
  const order = await prisma.wholesaleOrder.findUnique({ where: { id: orderId } });
  if (!order) throw AppError.notFound("Wholesale order not found");

  await assertOwnershipOrAdmin(order.supplierBusinessId, actorId, roles, "orders");

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.wholesaleOrder.update({
      where: { id: orderId },
      data: {
        ...(input.status ? { status: input.status as WholesaleOrderStatus } : {}),
        ...(input.paymentReconciled !== undefined ? { paymentReconciled: input.paymentReconciled } : {}),
      },
      include: { invoice: true },
    });

    if (input.paymentReconciled && row.invoice) {
      await tx.wholesaleInvoice.update({
        where: { id: row.invoice.id },
        data: { paidAt: new Date() },
      });
    }

    return tx.wholesaleOrder.findUnique({ where: { id: orderId }, include: { invoice: true } });
  });

  await recordAuditLog({
    actorId,
    action: "B2B_ORDER_UPDATED",
    targetType: "WholesaleOrder",
    targetId: orderId,
    metadata: input,
    ipAddress,
  });

  return updated;
}

export async function createTradeDispute(
  raisedById: string,
  input: z.infer<typeof createDisputeSchema>,
  ipAddress?: string
) {
  const dispute = await prisma.tradeDispute.create({
    data: {
      targetType: input.targetType,
      wholesaleOrderId: input.wholesaleOrderId ?? null,
      consumerOrderId: input.consumerOrderId ?? null,
      raisedById,
      reason: input.reason,
      details: input.details,
    },
  });

  await recordAuditLog({
    actorId: raisedById,
    action: "TRADE_DISPUTE_RAISED",
    targetType: "TradeDispute",
    targetId: dispute.id,
    metadata: { targetType: input.targetType },
    ipAddress,
  });

  return dispute;
}

export async function listAdminDisputes() {
  return prisma.tradeDispute.findMany({
    include: {
      raisedBy: { select: { id: true, fullName: true, email: true } },
      wholesaleOrder: { select: { id: true, poNumber: true, totalAmount: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function resolveAdminDispute(
  disputeId: string,
  adminId: string,
  input: z.infer<typeof resolveDisputeSchema>,
  ipAddress?: string
) {
  const existing = await prisma.tradeDispute.findUnique({ where: { id: disputeId } });
  if (!existing) throw AppError.notFound("Dispute not found");

  const updated = await prisma.tradeDispute.update({
    where: { id: disputeId },
    data: {
      status: input.status as DisputeStatus,
      resolutionNote: input.resolutionNote,
      resolvedById: adminId,
      resolvedAt: input.status === "RESOLVED" || input.status === "CLOSED" ? new Date() : null,
    },
  });

  await recordAuditLog({
    actorId: adminId,
    action: "TRADE_DISPUTE_RESOLVED",
    targetType: "TradeDispute",
    targetId: disputeId,
    metadata: { status: input.status },
    ipAddress,
  });

  return updated;
}

