import { prisma, Role } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { storageProvider } from "../storage/storage.service";
import { assertOwnershipOrAdmin } from "./businesses.service";

/**
 * Upload one or multiple photos for a business.
 */
export async function uploadBusinessPhotos(
  businessId: string,
  userId: string,
  roleOrRoles: Role | Role[],
  files: Express.Multer.File[],
  caption?: string
) {
  if (!files || files.length === 0) {
    throw AppError.badRequest("At least one image file is required", "NO_FILES_PROVIDED");
  }

  // Ensure caller is the business owner or an administrator
  await assertOwnershipOrAdmin(businessId, userId, roleOrRoles);

  // Check how many photos already exist for this business
  const existingCount = await prisma.businessPhoto.count({
    where: { businessId },
  });

  const createdPhotos = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const fileUrl = await storageProvider.uploadFile(file, "businesses");

    // The first photo uploaded for a business with 0 photos becomes the primary photo
    const isPrimary = existingCount === 0 && i === 0;

    const photo = await prisma.businessPhoto.create({
      data: {
        businessId,
        url: fileUrl,
        caption: caption || null,
        isPrimary,
      },
    });

    createdPhotos.push(photo);
  }

  return createdPhotos;
}

/**
 * Delete a photo from a business and remove the stored file.
 */
export async function deleteBusinessPhoto(
  businessId: string,
  photoId: string,
  userId: string,
  roleOrRoles: Role | Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roleOrRoles);

  const photo = await prisma.businessPhoto.findFirst({
    where: {
      id: photoId,
      businessId,
    },
  });

  if (!photo) {
    throw AppError.notFound("Photo not found or does not belong to this business");
  }

  // Remove file from persistent storage
  await storageProvider.deleteFile(photo.url);

  // Delete DB record
  await prisma.businessPhoto.delete({
    where: { id: photoId },
  });

  // If this was the primary photo, promote another photo as primary if available
  if (photo.isPrimary) {
    const nextPhoto = await prisma.businessPhoto.findFirst({
      where: { businessId },
      orderBy: { createdAt: "asc" },
    });

    if (nextPhoto) {
      await prisma.businessPhoto.update({
        where: { id: nextPhoto.id },
        data: { isPrimary: true },
      });
    }
  }

  return { success: true };
}

/**
 * Set a photo as the primary image for a business.
 */
export async function setPrimaryBusinessPhoto(
  businessId: string,
  photoId: string,
  userId: string,
  roleOrRoles: Role | Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roleOrRoles);

  const photo = await prisma.businessPhoto.findFirst({
    where: {
      id: photoId,
      businessId,
    },
  });

  if (!photo) {
    throw AppError.notFound("Photo not found or does not belong to this business");
  }

  // Unset all other photos as primary, set target photo as primary
  return prisma.$transaction(async (tx) => {
    await tx.businessPhoto.updateMany({
      where: { businessId },
      data: { isPrimary: false },
    });

    return tx.businessPhoto.update({
      where: { id: photoId },
      data: { isPrimary: true },
    });
  });
}

/**
 * List photos for a verified active business, or allow privileged owner/member/admin preview.
 */
export async function listBusinessPhotos(
  businessId: string,
  viewer?: { userId: string; role: Role; roles: Role[] }
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      ownerId: true,
      isActive: true,
      verificationStatus: true,
    },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  let canView = business.isActive && business.verificationStatus === "VERIFIED";
  if (!canView && viewer) {
    const isAdmin = viewer.roles.includes(Role.ADMIN) || viewer.role === Role.ADMIN;
    if (isAdmin || business.ownerId === viewer.userId) {
      canView = true;
    } else {
      const member = await prisma.businessMember.findUnique({
        where: { businessId_userId: { businessId, userId: viewer.userId } },
      });
      if (member?.isActive) canView = true;
    }
  }

  if (!canView) {
    throw AppError.notFound("Business not found");
  }

  return prisma.businessPhoto.findMany({
    where: { businessId },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  });
}

