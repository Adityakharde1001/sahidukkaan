import { prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";

export async function notifyUser(input: {
  userId: string;
  title: string;
  message: string;
  category?: "ORDER" | "BOOKING" | "CAMPAIGN" | "VERIFICATION" | "B2B" | "SYSTEM";
  linkHref?: string;
}) {
  try {
    return await prisma.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        message: input.message,
        category: input.category || "SYSTEM",
        linkHref: input.linkHref || null,
      },
    });
  } catch {
    // Non-blocking notification helper
    return null;
  }
}

export async function listMyNotifications(userId: string) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationRead(id: string, userId: string) {
  const existing = await prisma.notification.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) {
    throw AppError.notFound("Notification not found");
  }
  return prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });
}

export async function markAllNotificationsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return { success: true };
}

