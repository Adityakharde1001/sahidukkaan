import { z } from "zod";
import { DayOfWeek, Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "../businesses/businesses.service";

const variantOptionSchema = z.object({
  name: z.string().trim().min(1).max(60),
  priceDelta: z.number().min(-10000).max(100000).default(0),
});

const addonOptionSchema = z.object({
  name: z.string().trim().min(1).max(60),
  price: z.number().min(0).max(100000),
});

export const createServiceItemSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  price: z.number().min(0).max(1000000).nullable().optional(),
  itemType: z.enum(["DISH", "PRODUCT", "SERVICE"]).default("SERVICE"),
  categoryName: z.string().trim().min(1).max(80).default("General"),
  dietaryType: z.enum(["VEG", "NON_VEG", "EGGETARIAN", "VEGAN"]).nullable().optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  variants: z.array(variantOptionSchema).max(10).optional(),
  addons: z.array(addonOptionSchema).max(15).optional(),
  stockQty: z.number().int().min(0).max(1000000).nullable().optional(),
  isAvailable: z.boolean().optional().default(true),
});

export const updateServiceItemSchema = createServiceItemSchema.partial();

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const upsertHoursSchema = z.object({
  hours: z
    .array(
      z.object({
        dayOfWeek: z.enum([
          "MONDAY",
          "TUESDAY",
          "WEDNESDAY",
          "THURSDAY",
          "FRIDAY",
          "SATURDAY",
          "SUNDAY",
        ]),
        openTime: z.string().regex(timeRegex, "openTime must be HH:mm"),
        closeTime: z.string().regex(timeRegex, "closeTime must be HH:mm"),
        isClosed: z.boolean().default(false),
      })
    )
    .min(1)
    .max(7),
});

export async function listBusinessServices(
  businessId: string,
  viewer?: { userId: string; role: Role; roles: Role[] }
) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw AppError.notFound("Business not found");

  const isPrivileged =
    Boolean(viewer) && (hasAnyRole(viewer, Role.ADMIN) || business.ownerId === viewer!.userId);

  if (!isPrivileged && (!business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED)) {
    throw AppError.notFound("Business not found");
  }

  return prisma.businessService.findMany({
    where: {
      businessId,
      ...(isPrivileged ? {} : { isAvailable: true }),
    },
    orderBy: [{ categoryName: "asc" }, { name: "asc" }],
  });
}

export async function createBusinessServiceItem(
  businessId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof createServiceItemSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "catalogue");

  const item = await prisma.businessService.create({
    data: {
      businessId,
      name: input.name,
      description: input.description?.trim() || null,
      price: input.price ?? null,
      itemType: input.itemType,
      categoryName: input.categoryName,
      dietaryType: input.dietaryType ?? null,
      imageUrl: input.imageUrl?.trim() || null,
      variants: input.variants ?? undefined,
      addons: input.addons ?? undefined,
      stockQty: input.stockQty ?? null,
      isAvailable: input.isAvailable ?? true,
    },
  });

  await recordAuditLog({
    actorId,
    action: "CATALOGUE_ITEM_CREATED",
    targetType: "BusinessService",
    targetId: item.id,
    metadata: { businessId, name: item.name, itemType: item.itemType },
    ipAddress,
  });

  return item;
}

export async function updateBusinessServiceItem(
  businessId: string,
  serviceId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof updateServiceItemSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "catalogue");

  const existing = await prisma.businessService.findFirst({
    where: { id: serviceId, businessId },
  });
  if (!existing) throw AppError.notFound("Catalogue item not found");

  const updated = await prisma.businessService.update({
    where: { id: serviceId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
      ...(input.itemType !== undefined ? { itemType: input.itemType } : {}),
      ...(input.categoryName !== undefined ? { categoryName: input.categoryName } : {}),
      ...(input.dietaryType !== undefined ? { dietaryType: input.dietaryType } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl?.trim() || null } : {}),
      ...(input.variants !== undefined ? { variants: input.variants } : {}),
      ...(input.addons !== undefined ? { addons: input.addons } : {}),
      ...(input.stockQty !== undefined ? { stockQty: input.stockQty } : {}),
      ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
    },
  });

  await recordAuditLog({
    actorId,
    action: "CATALOGUE_ITEM_UPDATED",
    targetType: "BusinessService",
    targetId: serviceId,
    metadata: { businessId },
    ipAddress,
  });

  return updated;
}

export async function deleteBusinessServiceItem(
  businessId: string,
  serviceId: string,
  actorId: string,
  roles: Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles, "catalogue");

  const existing = await prisma.businessService.findFirst({
    where: { id: serviceId, businessId },
  });
  if (!existing) throw AppError.notFound("Catalogue item not found");

  await prisma.businessService.delete({ where: { id: serviceId } });

  await recordAuditLog({
    actorId,
    action: "CATALOGUE_ITEM_DELETED",
    targetType: "BusinessService",
    targetId: serviceId,
    metadata: { businessId, name: existing.name },
    ipAddress,
  });

  return { success: true };
}

export async function upsertBusinessOperatingHours(
  businessId: string,
  actorId: string,
  roles: Role[],
  input: z.infer<typeof upsertHoursSchema>,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, actorId, roles);

  const saved = await prisma.$transaction(async (tx) => {
    const out = [];
    for (const h of input.hours) {
      const row = await tx.operatingHours.upsert({
        where: {
          businessId_dayOfWeek: {
            businessId,
            dayOfWeek: h.dayOfWeek as DayOfWeek,
          },
        },
        update: {
          openTime: h.openTime,
          closeTime: h.closeTime,
          isClosed: h.isClosed,
        },
        create: {
          businessId,
          dayOfWeek: h.dayOfWeek as DayOfWeek,
          openTime: h.openTime,
          closeTime: h.closeTime,
          isClosed: h.isClosed,
        },
      });
      out.push(row);
    }
    return out;
  });

  await recordAuditLog({
    actorId,
    action: "OPERATING_HOURS_UPDATED",
    targetType: "Business",
    targetId: businessId,
    metadata: { daysUpdated: input.hours.length },
    ipAddress,
  });

  return saved;
}

