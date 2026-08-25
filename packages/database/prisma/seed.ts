import {
  PrismaClient,
  Role,
  VerificationStatus,
  DayOfWeek,
} from "../generated/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function main() {
  // Clear existing data
  console.log("Clearing existing data...");
  await prisma.review.deleteMany({});
  await prisma.businessService.deleteMany({});
  await prisma.operatingHours.deleteMany({});
  await prisma.businessPhoto.deleteMany({});
  await prisma.business.deleteMany({});
  await prisma.subcategory.deleteMany({});
  await prisma.category.deleteMany({});
  await prisma.user.deleteMany({});
  console.log("Data cleared.\n");

  const passwordHash = await bcrypt.hash("Password@123", 12);

  const admin = await prisma.user.create({
    data: {
      fullName: "Admin User",
      email: "admin@sahidukkaan.in",
      passwordHash,
      role: Role.ADMIN,
      isVerified: true,
    },
  });

  const owner = await prisma.user.create({
    data: {
      fullName: "Rahul Sharma",
      email: "owner@sahidukkaan.in",
      passwordHash,
      role: Role.OWNER,
      city: "Pune",
      state: "Maharashtra",
      isVerified: true,
    },
  });

  const customer = await prisma.user.create({
    data: {
      fullName: "Priya Patel",
      email: "customer@sahidukkaan.in",
      passwordHash,
      role: Role.USER,
    },
  });

  const categoryDefs: Record<string, string[]> = {
    "Food & Dining": ["Restaurants", "Bakeries", "Street Food"],
    "Home Services": ["Electricians", "Plumbers", "Cleaners"],
    "Health & Wellness": ["Clinics", "Pharmacies", "Gyms"],
  };

  const subcategoryIds: Record<string, string> = {};

  for (const [catName, subs] of Object.entries(categoryDefs)) {
    const category = await prisma.category.create({
      data: {
        name: catName,
        slug: slugify(catName),
      },
    });

    for (const subName of subs) {
      const sub = await prisma.subcategory.create({
        data: {
          name: subName,
          slug: slugify(subName),
          categoryId: category.id,
        },
      });

      subcategoryIds[subName] = sub.id;
    }
  }

  const business = await prisma.business.create({
    data: {
      name: "Green Leaf Restaurant",
      slug: "green-leaf-restaurant-kothrud",
      description: "Family-friendly multi-cuisine restaurant in Kothrud.",

      ownerId: owner.id,
      subcategoryId: subcategoryIds["Restaurants"],

      address: "12 FC Road",
      area: "Kothrud",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411038",

      latitude: 18.5074,
      longitude: 73.8077,

      phone: "9800000002",
      email: "contact@greenleaf.example",

      verificationStatus: VerificationStatus.VERIFIED,
      verifiedAt: new Date(),

      photos: {
        create: [
          {
            url: "https://picsum.photos/seed/greenleaf1/600/400",
            isPrimary: true,
          },
          {
            url: "https://picsum.photos/seed/greenleaf2/600/400",
          },
        ],
      },

      hours: {
        create: (
          [
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY",
          ] as DayOfWeek[]
        ).map((day) => ({
          dayOfWeek: day,
          openTime: "11:00",
          closeTime: "23:00",
          isClosed: false,
        })),
      },

      services: {
        create: [
          {
            name: "Dine-in",
            description: "Seating for up to 60",
          },
          {
            name: "Home delivery",
            description: "Within 5km",
            price: 0,
          },
        ],
      },
    },
  });

  const review = await prisma.review.create({
    data: {
      businessId: business.id,
      userId: customer.id,
      rating: 5,
      comment: "Great food and quick service.",
    },
  });

  await prisma.business.update({
    where: {
      id: business.id,
    },
    data: {
      avgRating: review.rating,
      reviewCount: 1,
    },
  });

  console.log("Seed complete.");
  console.log(
    "Login as owner: owner@sahidukkaan.in / Password@123"
  );
  console.log(
    "Login as admin: admin@sahidukkaan.in / Password@123"
  );
  console.log(
    "Login as customer: customer@sahidukkaan.in / Password@123"
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());