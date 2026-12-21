import { PrismaClient, Role } from "../generated/client";
import bcrypt from "bcryptjs";
import { seedCategories } from "./seed-categories";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding SahiDukkaan categories and system operator accounts...");

  // 1. Canonical hierarchical categories (no duplicates or overlapping categories)
  await seedCategories(prisma);

  // 2. Clean up legacy placeholder dev listing if still present (never fabricate local listings)
  const legacyPlaceholder = await prisma.business.findUnique({
    where: { slug: "green-leaf-restaurant-kothrud" },
    select: { id: true, name: true },
  });

  if (legacyPlaceholder) {
    await prisma.business.delete({ where: { id: legacyPlaceholder.id } });
    console.log(`Removed legacy placeholder listing: ${legacyPlaceholder.name}`);
  }

  // Also strip any leftover external picsum.photos placeholder rows
  await prisma.businessPhoto.deleteMany({
    where: { url: { contains: "picsum.photos" } },
  });

  // 3. Upsert core administrative & operator accounts for workflow verification
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  await prisma.user.upsert({
    where: { email: "admin@sahidukkaan.in" },
    update: {
      role: Role.ADMIN,
      roles: [Role.USER, Role.ADMIN],
      isVerified: true,
    },
    create: {
      fullName: "Admin User",
      email: "admin@sahidukkaan.in",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      roles: [Role.USER, Role.ADMIN],
      isVerified: true,
      city: "Shrirampur",
      state: "Maharashtra",
    },
  });

  const ownerPasswordHash = await bcrypt.hash("Owner@123", 10);
  await prisma.user.upsert({
    where: { email: "owner@sahidukkaan.in" },
    update: {
      city: "Shrirampur",
      state: "Maharashtra",
    },
    create: {
      fullName: "Rahul Sharma",
      email: "owner@sahidukkaan.in",
      passwordHash: ownerPasswordHash,
      role: Role.OWNER,
      roles: [Role.USER, Role.OWNER],
      isVerified: true,
      city: "Shrirampur",
      state: "Maharashtra",
    },
  });

  const customerPasswordHash = await bcrypt.hash("User@123", 10);
  await prisma.user.upsert({
    where: { email: "customer@sahidukkaan.in" },
    update: {
      city: "Shrirampur",
      state: "Maharashtra",
    },
    create: {
      fullName: "Priya Patel",
      email: "customer@sahidukkaan.in",
      passwordHash: customerPasswordHash,
      role: Role.USER,
      roles: [Role.USER],
      city: "Shrirampur",
      state: "Maharashtra",
    },
  });

  console.log("Seeding complete. Zero placeholder businesses seeded.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });