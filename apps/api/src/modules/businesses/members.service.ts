import { BusinessMemberRole, Role, prisma } from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { assertOwnershipOrAdmin } from "./businesses.service";
import { AddMemberInput, UpdateMemberInput } from "./businesses.schema";

async function assertOwnerOrAdminOnly(businessId: string, userId: string, roles: Role[]) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw AppError.notFound("Business not found");

  const isAdmin = hasAnyRole({ role: Role.USER, roles }, Role.ADMIN);
  if (business.ownerId !== userId && !isAdmin) {
    throw AppError.forbidden("Only the business owner or an administrator can manage staff members");
  }
  return business;
}

export async function listBusinessMembers(
  businessId: string,
  userId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  return prisma.businessMember.findMany({
    where: { businessId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function addBusinessMember(
  businessId: string,
  actorId: string,
  roles: Role[],
  input: AddMemberInput,
  ipAddress?: string
) {
  await assertOwnerOrAdminOnly(businessId, actorId, roles);

  const targetUser = await prisma.user.findFirst({
    where: { email: { equals: input.email.trim().toLowerCase(), mode: "insensitive" } },
  });

  if (!targetUser || !targetUser.isActive) {
    throw AppError.notFound(
      "No active SahiDukkaan user found with that email. Ask them to register first.",
      "MEMBER_USER_NOT_FOUND"
    );
  }

  const member = await prisma.businessMember.upsert({
    where: {
      businessId_userId: { businessId, userId: targetUser.id },
    },
    update: {
      memberRole: input.memberRole as BusinessMemberRole,
      canManageCatalogue: Boolean(input.canManageCatalogue),
      canManageOrders: input.canManageOrders ?? true,
      canManagePromotions: Boolean(input.canManagePromotions),
      isActive: true,
    },
    create: {
      businessId,
      userId: targetUser.id,
      memberRole: input.memberRole as BusinessMemberRole,
      canManageCatalogue: Boolean(input.canManageCatalogue),
      canManageOrders: input.canManageOrders ?? true,
      canManagePromotions: Boolean(input.canManagePromotions),
    },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
        },
      },
    },
  });

  await recordAuditLog({
    actorId,
    action: "BUSINESS_MEMBER_ADDED",
    targetType: "BusinessMember",
    targetId: member.id,
    metadata: { businessId, targetUserId: targetUser.id, memberRole: member.memberRole },
    ipAddress,
  });

  return member;
}

export async function updateBusinessMember(
  businessId: string,
  memberId: string,
  actorId: string,
  roles: Role[],
  input: UpdateMemberInput,
  ipAddress?: string
) {
  const business = await assertOwnerOrAdminOnly(businessId, actorId, roles);

  const existing = await prisma.businessMember.findFirst({
    where: { id: memberId, businessId },
  });
  if (!existing) throw AppError.notFound("Team member not found");

  if (existing.userId === business.ownerId && input.isActive === false) {
    throw AppError.badRequest("Cannot deactivate primary business owner membership", "CANNOT_REMOVE_OWNER");
  }

  const updated = await prisma.businessMember.update({
    where: { id: memberId },
    data: {
      ...(input.memberRole !== undefined ? { memberRole: input.memberRole as BusinessMemberRole } : {}),
      ...(input.canManageCatalogue !== undefined ? { canManageCatalogue: input.canManageCatalogue } : {}),
      ...(input.canManageOrders !== undefined ? { canManageOrders: input.canManageOrders } : {}),
      ...(input.canManagePromotions !== undefined ? { canManagePromotions: input.canManagePromotions } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
        },
      },
    },
  });

  await recordAuditLog({
    actorId,
    action: "BUSINESS_MEMBER_UPDATED",
    targetType: "BusinessMember",
    targetId: memberId,
    metadata: { businessId },
    ipAddress,
  });

  return updated;
}

export async function removeBusinessMember(
  businessId: string,
  memberId: string,
  actorId: string,
  roles: Role[],
  ipAddress?: string
) {
  const business = await assertOwnerOrAdminOnly(businessId, actorId, roles);

  const existing = await prisma.businessMember.findFirst({
    where: { id: memberId, businessId },
  });
  if (!existing) throw AppError.notFound("Team member not found");

  if (existing.userId === business.ownerId) {
    throw AppError.badRequest("Cannot remove the primary business owner", "CANNOT_REMOVE_OWNER");
  }

  await prisma.businessMember.delete({ where: { id: memberId } });

  await recordAuditLog({
    actorId,
    action: "BUSINESS_MEMBER_REMOVED",
    targetType: "BusinessMember",
    targetId: memberId,
    metadata: { businessId, removedUserId: existing.userId },
    ipAddress,
  });

  return { success: true };
}

