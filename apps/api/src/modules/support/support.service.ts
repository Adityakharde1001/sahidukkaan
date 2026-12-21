import crypto from "crypto";
import { z } from "zod";
import {
  Role,
  SupportTicketCategory,
  SupportTicketStatus,
  prisma,
} from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { notifyUser } from "../notifications/notifications.service";

export const createSupportTicketSchema = z.object({
  category: z
    .enum([
      "GENERAL",
      "LISTING_CORRECTION",
      "ORDER_ISSUE",
      "PARTNER_ONBOARDING",
      "GRIEVANCE",
      "PRIVACY_LEGAL",
    ])
    .default("GENERAL"),
  subject: z.string().trim().min(4).max(160),
  message: z.string().trim().min(10).max(2000),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().max(160),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, "Invalid phone format")
    .optional()
    .or(z.literal("")),
  businessId: z.string().uuid().optional().or(z.literal("")),
});

export const updateSupportTicketSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"]),
  adminNotes: z.string().trim().max(1000).optional(),
});

function buildTicketNumber(): string {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SD-SUP-${token}`;
}

export async function createSupportTicket(
  input: z.infer<typeof createSupportTicketSchema>,
  userId?: string,
  ipAddress?: string
) {
  const cleanBusinessId = input.businessId?.trim() || null;
  if (cleanBusinessId) {
    const biz = await prisma.business.findUnique({
      where: { id: cleanBusinessId },
      select: { id: true },
    });
    if (!biz) {
      throw AppError.notFound("Referenced business not found", "BUSINESS_NOT_FOUND");
    }
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber: buildTicketNumber(),
      userId: userId ?? null,
      businessId: cleanBusinessId,
      category: input.category as SupportTicketCategory,
      subject: input.subject,
      message: input.message,
      contactName: input.contactName,
      contactEmail: input.contactEmail.toLowerCase(),
      contactPhone: input.contactPhone?.trim() || null,
      status: SupportTicketStatus.OPEN,
    },
    include: {
      business: { select: { id: true, name: true, city: true } },
    },
  });

  await recordAuditLog({
    actorId: userId ?? null,
    action: "SUPPORT_TICKET_CREATED",
    targetType: "SupportTicket",
    targetId: ticket.id,
    metadata: {
      ticketNumber: ticket.ticketNumber,
      category: ticket.category,
      businessId: cleanBusinessId,
    },
    ipAddress,
  });

  // Notify administrators in-app cleanly
  const admins = await prisma.user.findMany({
    where: {
      OR: [{ role: Role.ADMIN }, { roles: { has: Role.ADMIN } }],
      isActive: true,
    },
    select: { id: true },
    take: 5,
  });

  await Promise.all(
    admins.map((admin) =>
      notifyUser({
        userId: admin.id,
        title: `New Support Ticket (${ticket.ticketNumber})`,
        message: `${ticket.category}: ${ticket.subject}`,
        category: "SYSTEM",
        linkHref: "/admin",
      })
    )
  );

  return ticket;
}

export async function listMySupportTickets(userId: string) {
  return prisma.supportTicket.findMany({
    where: { userId },
    include: {
      business: { select: { id: true, name: true, city: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listAdminSupportTickets(status?: SupportTicketStatus) {
  return prisma.supportTicket.findMany({
    where: { ...(status ? { status } : {}) },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      business: { select: { id: true, name: true, city: true } },
      resolvedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateAdminSupportTicket(
  ticketId: string,
  adminId: string,
  input: z.infer<typeof updateSupportTicketSchema>,
  ipAddress?: string
) {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) throw AppError.notFound("Support ticket not found");

  const isDone = input.status === "RESOLVED" || input.status === "CLOSED";
  const updated = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status: input.status as SupportTicketStatus,
      adminNotes: input.adminNotes?.trim() || existing.adminNotes,
      resolvedById: isDone ? adminId : existing.resolvedById,
      resolvedAt: isDone ? new Date() : existing.resolvedAt,
    },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      business: { select: { id: true, name: true, city: true } },
    },
  });

  await recordAuditLog({
    actorId: adminId,
    action: "SUPPORT_TICKET_UPDATED",
    targetType: "SupportTicket",
    targetId: ticketId,
    metadata: { ticketNumber: existing.ticketNumber, status: input.status },
    ipAddress,
  });

  if (existing.userId) {
    await notifyUser({
      userId: existing.userId,
      title: `Support Ticket ${existing.ticketNumber}: ${input.status}`,
      message: input.adminNotes?.trim() || `Your support request has been updated to ${input.status}.`,
      category: "SYSTEM",
      linkHref: "/contact",
    });
  }

  return updated;
}
