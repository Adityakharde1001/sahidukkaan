import { DocumentType, Role, VerificationStatus, prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { storageProvider } from "../storage/storage.service";
import { assertOwnershipOrAdmin } from "./businesses.service";
import { ReviewDocumentInput, UploadDocumentBodyInput } from "./businesses.schema";

export async function listBusinessDocuments(
  businessId: string,
  userId: string,
  roles: Role[]
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  return prisma.verificationDocument.findMany({
    where: { businessId },
    include: {
      uploadedBy: {
        select: { id: true, fullName: true, email: true },
      },
      reviewedBy: {
        select: { id: true, fullName: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listAllAdminDocuments(status?: VerificationStatus) {
  return prisma.verificationDocument.findMany({
    where: {
      ...(status ? { status } : {}),
    },
    include: {
      business: {
        select: {
          id: true,
          name: true,
          city: true,
          verificationStatus: true,
        },
      },
      uploadedBy: {
        select: { id: true, fullName: true, email: true },
      },
      reviewedBy: {
        select: { id: true, fullName: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function uploadBusinessDocument(
  businessId: string,
  userId: string,
  roles: Role[],
  file: Express.Multer.File | undefined,
  input: UploadDocumentBodyInput,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  if (!file) {
    throw AppError.badRequest("Verification document file is required", "NO_FILE_PROVIDED");
  }

  const fileUrl = await storageProvider.uploadFile(file, "verification-docs");

  const [doc] = await prisma.$transaction([
    prisma.verificationDocument.create({
      data: {
        businessId,
        uploadedById: userId,
        documentType: input.documentType as DocumentType,
        title: input.title,
        documentNumber: input.documentNumber?.trim() || null,
        fileUrl,
        status: VerificationStatus.PENDING,
      },
    }),
    prisma.business.updateMany({
      where: {
        id: businessId,
        verificationStatus: { in: [VerificationStatus.SUBMITTED, VerificationStatus.REJECTED] },
      },
      data: {
        verificationStatus: VerificationStatus.PENDING,
      },
    }),
  ]);

  await recordAuditLog({
    actorId: userId,
    action: "DOCUMENT_SUBMITTED",
    targetType: "VerificationDocument",
    targetId: doc.id,
    metadata: { businessId, documentType: doc.documentType, title: doc.title },
    ipAddress,
  });

  return doc;
}

export async function deleteBusinessDocument(
  businessId: string,
  docId: string,
  userId: string,
  roles: Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);

  const doc = await prisma.verificationDocument.findFirst({
    where: { id: docId, businessId },
  });
  if (!doc) throw AppError.notFound("Verification document not found");

  await storageProvider.deleteFile(doc.fileUrl);
  await prisma.verificationDocument.delete({ where: { id: docId } });

  await recordAuditLog({
    actorId: userId,
    action: "DOCUMENT_DELETED",
    targetType: "VerificationDocument",
    targetId: docId,
    metadata: { businessId, title: doc.title },
    ipAddress,
  });

  return { success: true };
}

export async function reviewBusinessDocument(
  businessId: string,
  docId: string,
  adminUserId: string,
  input: ReviewDocumentInput,
  ipAddress?: string
) {
  const existing = await prisma.verificationDocument.findFirst({
    where: { id: docId, businessId },
  });
  if (!existing) throw AppError.notFound("Verification document not found");

  const updated = await prisma.verificationDocument.update({
    where: { id: docId },
    data: {
      status: input.status as VerificationStatus,
      reviewerNotes: input.reviewerNotes?.trim() || null,
      reviewedById: adminUserId,
      reviewedAt: new Date(),
    },
  });

  await recordAuditLog({
    actorId: adminUserId,
    action: input.status === "VERIFIED" ? "DOCUMENT_VERIFIED" : "DOCUMENT_REJECTED",
    targetType: "VerificationDocument",
    targetId: docId,
    metadata: { businessId, status: input.status, reviewerNotes: updated.reviewerNotes },
    ipAddress,
  });

  return updated;
}

