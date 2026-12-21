import { Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "./businesses.service";
import { CreateBranchInput, UpdateBranchInput } from "./businesses.schema";

export async function listBusinessBranches(
  businessId: string,
  viewer?: { userId: string; role: Role; roles: Role[] }
) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw AppError.notFound("Business not found");

  const isPrivileged =
    Boolean(viewer) &&
    (hasAnyRole(viewer, Role.ADMIN) || business.ownerId === viewer!.userId);

  if (!isPrivileged && (!business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED)) {
    throw AppError.notFound("Business not found");
  }

  return prisma.businessBranch.findMany({
    where: {
      businessId,
      ...(isPrivileged ? {} : { isActive: true }),
    },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  });
}

export async function createBusinessBranch(
  businessId: string,
  userId: string,
  roles: Role | Role[],
  input: CreateBranchInput,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  const created = await prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.businessBranch.updateMany({
        where: { businessId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return tx.businessBranch.create({
      data: {
        businessId,
        name: input.name,
        isPrimary: Boolean(input.isPrimary),
        address: input.address,
        area: input.area,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        latitude: input.latitude,
        longitude: input.longitude,
        phone: input.phone?.trim() || null,
      },
    });
  });

  await recordAuditLog({
    actorId: userId,
    action: "BRANCH_CREATED",
    targetType: "BusinessBranch",
    targetId: created.id,
    metadata: { businessId, name: created.name, city: created.city },
    ipAddress,
  });

  return created;
}

export async function updateBusinessBranch(
  businessId: string,
  branchId: string,
  userId: string,
  roles: Role | Role[],
  input: UpdateBranchInput,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  const existing = await prisma.businessBranch.findFirst({
    where: { id: branchId, businessId },
  });
  if (!existing) throw AppError.notFound("Branch not found");

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.businessBranch.updateMany({
        where: { businessId, isPrimary: true, NOT: { id: branchId } },
        data: { isPrimary: false },
      });
    }

    return tx.businessBranch.update({
      where: { id: branchId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.area !== undefined ? { area: input.area } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.state !== undefined ? { state: input.state } : {}),
        ...(input.pincode !== undefined ? { pincode: input.pincode } : {}),
        ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
        ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });
  });

  await recordAuditLog({
    actorId: userId,
    action: "BRANCH_UPDATED",
    targetType: "BusinessBranch",
    targetId: branchId,
    metadata: { businessId },
    ipAddress,
  });

  return updated;
}

export async function deleteBusinessBranch(
  businessId: string,
  branchId: string,
  userId: string,
  roles: Role | Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  const existing = await prisma.businessBranch.findFirst({
    where: { id: branchId, businessId },
  });
  if (!existing) throw AppError.notFound("Branch not found");

  const totalCount = await prisma.businessBranch.count({
    where: { businessId, isActive: true },
  });
  if (totalCount <= 1 && existing.isActive) {
    throw AppError.badRequest(
      "Cannot remove the sole active branch of a business",
      "SOLE_BRANCH_REQUIRED"
    );
  }

  await prisma.businessBranch.delete({ where: { id: branchId } });

  if (existing.isPrimary) {
    const replacement = await prisma.businessBranch.findFirst({
      where: { businessId, isActive: true },
      orderBy: { createdAt: "asc" },
    });
    if (replacement) {
      await prisma.businessBranch.update({
        where: { id: replacement.id },
        data: { isPrimary: true },
      });
    }
  }

  await recordAuditLog({
    actorId: userId,
    action: "BRANCH_DELETED",
    targetType: "BusinessBranch",
    targetId: branchId,
    metadata: { businessId, name: existing.name },
    ipAddress,
  });

  return { success: true };
}

