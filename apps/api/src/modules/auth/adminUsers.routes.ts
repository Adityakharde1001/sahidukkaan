import { Router } from "express";
import { z } from "zod";
import { Role, prisma } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import { recordAuditLog } from "../../utils/audit";
import { notifyUser } from "../notifications/notifications.service";

export const adminUsersRouter = Router();

const governanceSchema = z.object({
  roles: z
    .array(z.enum(["USER", "OWNER", "ADMIN", "SUPPLIER", "DELIVERY_PARTNER"]))
    .min(1)
    .max(5)
    .optional(),
  isActive: z.boolean().optional(),
});

adminUsersRouter.get(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (req, res) => {
    const q = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
            ],
          }
        : undefined,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        roles: true,
        city: true,
        preferredLanguage: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: { businesses: true, consumerOrders: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    res.json(users);
  })
);

adminUsersRouter.patch(
  "/:userId/governance",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(governanceSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const { userId } = req.params;
    const { roles, isActive } = req.body as z.infer<typeof governanceSchema>;

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw AppError.notFound("User not found");

    if (userId === req.user.userId) {
      if (isActive === false) {
        throw AppError.badRequest("You cannot suspend your own admin account", "SELF_LOCKOUT_PREVENTED");
      }
      if (roles && !roles.includes("ADMIN")) {
        throw AppError.badRequest("You cannot remove ADMIN from your own active session", "SELF_LOCKOUT_PREVENTED");
      }
    }

    const nextRoles = roles
      ? Array.from(new Set(roles)) as Role[]
      : target.roles;
    const primaryRole: Role = nextRoles.includes(Role.ADMIN)
      ? Role.ADMIN
      : nextRoles.includes(Role.OWNER)
        ? Role.OWNER
        : nextRoles[0] || Role.USER;

    const shouldBumpToken =
      isActive === false ||
      (roles !== undefined && target.roles.some((r) => !nextRoles.includes(r)));

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(roles ? { roles: nextRoles, role: primaryRole } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(shouldBumpToken ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        roles: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    await recordAuditLog({
      actorId: req.user.userId,
      action: "USER_GOVERNANCE_UPDATED",
      targetType: "User",
      targetId: userId,
      metadata: { roles: nextRoles, isActive },
      ipAddress: req.ip,
    });

    await notifyUser({
      userId,
      title: "Account Permissions Updated",
      message:
        isActive === false
          ? "Your account has been suspended by platform administration."
          : `Your active workspace roles were updated (${nextRoles.join(", ")}).`,
      category: "SYSTEM",
      linkHref: "/account",
    });

    res.json(updated);
  })
);

