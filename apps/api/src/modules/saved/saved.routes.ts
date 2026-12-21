import { Router } from "express";
import { VerificationStatus, prisma } from "@sahidukkaan/database";
import { requireAuth } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";

export const savedRouter = Router();

savedRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();

    const rows = await prisma.savedBusiness.findMany({
      where: {
        userId: req.user.userId,
        business: {
          isActive: true,
          verificationStatus: VerificationStatus.VERIFIED,
        },
      },
      include: {
        business: {
          include: {
            subcategory: { include: { category: true } },
            photos: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            hours: true,
            branches: { where: { isActive: true }, orderBy: { isPrimary: "desc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(rows.map((r) => r.business));
  })
);

savedRouter.post(
  "/:businessId",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const { businessId } = req.params;

    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true, isActive: true, verificationStatus: true },
    });

    if (!business || !business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED) {
      throw AppError.notFound("Verified business not found");
    }

    const saved = await prisma.savedBusiness.upsert({
      where: {
        userId_businessId: {
          userId: req.user.userId,
          businessId,
        },
      },
      update: {},
      create: {
        userId: req.user.userId,
        businessId,
      },
    });

    res.status(201).json(saved);
  })
);

savedRouter.delete(
  "/:businessId",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    await prisma.savedBusiness.deleteMany({
      where: {
        userId: req.user.userId,
        businessId: req.params.businessId,
      },
    });
    res.json({ success: true });
  })
);

