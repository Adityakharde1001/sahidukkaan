import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database with test data...");

  try {
    // Delete existing data to start fresh
    console.log("Clearing existing data...");
    await prisma.review.deleteMany({});
    await prisma.businessService.deleteMany({});
    await prisma.operatingHours.deleteMany({});
    await prisma.businessPhoto.deleteMany({});
    await prisma.business.deleteMany({});
    await prisma.subcategory.deleteMany({});
    await prisma.category.deleteMany({});
    await prisma.user.deleteMany({});

    // Create test owner user
    console.log("Creating owner user...");
    const owner = await prisma.user.create({
      data: {
        fullName: "Business Owner",
        email: "owner@sahidukkaan.local",
        passwordHash: "HASHED_PASSWORD",
      role: "OWNER",
        isVerified: true,
      },
    });

    // Create reviewers
    console.log("Creating reviewer users...");
    const reviewer1 = await prisma.user.create({
      data: {
        fullName: "Rajesh Patel",
        email: "reviewer1@sahidukkaan.local",
        passwordHash: "HASHED_PASSWORD",
        role: Role.USER,
        isVerified: true,
      },
    });

    const reviewer2 = await prisma.user.create({
      data: {
        fullName: "Priya Sharma",
        email: "reviewer2@sahidukkaan.local",
        passwordHash: "HASHED_PASSWORD",
        role: Role.USER,
        isVerified: true,
      },
    });

    // Create categories
    console.log("Creating categories...");
    const foodCategory = await prisma.category.create({
      data: {
        name: "Food & Beverages",
        slug: "food-beverages",
        description: "Restaurants and food services",
      },
    });

    const fitnessCategory = await prisma.category.create({
      data: {
        name: "Fitness & Wellness",
        slug: "fitness-wellness",
        description: "Gyms and fitness centers",
      },
    });

    // Create subcategories
    console.log("Creating subcategories...");
    const restaurantSubcat = await prisma.subcategory.create({
      data: {
        name: "Restaurant",
        slug: "restaurant",
        description: "Full-service restaurants",
        categoryId: foodCategory.id,
      },
    });

    const gymSubcat = await prisma.subcategory.create({
      data: {
        name: "Gym",
        slug: "gym",
        description: "Fitness and gym facilities",
        categoryId: fitnessCategory.id,
      },
    });

    // Create first business: Green Leaf Restaurant
    console.log("Creating Green Leaf Restaurant...");
    const greenLeaf = await prisma.business.create({
      data: {
        name: "Green Leaf Restaurant",
        slug: "green-leaf-restaurant",
        description:
          "Authentic Indian cuisine with a modern twist. Fresh ingredients sourced daily from local farmers. Specializing in North Indian and Pan-Asian cuisines.",
        ownerId: owner.id,
        subcategoryId: restaurantSubcat.id,
        address: "456 Maple Street",
        area: "Commerce Sector",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600090",
        latitude: 13.0827,
        longitude: 80.2707,
        phone: "+91-44-2346-5678",
        email: "info@greenleaf.com",
        website: "https://greenleafcuisine.com",
        verificationStatus: VerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        avgRating: 4.5,
        reviewCount: 2,
      },
    });

    // Add photo to Green Leaf
    console.log("Adding photos to Green Leaf Restaurant...");
    await prisma.businessPhoto.create({
      data: {
        businessId: greenLeaf.id,
        url: "https://images.unsplash.com/photo-1555939594-58d7cb561e1f?w=800",
        caption: "Restaurant interior with ambient lighting",
        isPrimary: true,
      },
    });

    // Add operating hours to Green Leaf
    console.log("Adding operating hours to Green Leaf Restaurant...");
    const hoursData: Array<{
      dayOfWeek: DayOfWeek;
      openTime: string;
      closeTime: string;
      isClosed: boolean;
    }> = [
      { dayOfWeek: "MONDAY", openTime: "11:00", closeTime: "23:00", isClosed: false },
      { dayOfWeek: "TUESDAY", openTime: "11:00", closeTime: "23:00", isClosed: false },
      { dayOfWeek: "WEDNESDAY", openTime: "11:00", closeTime: "23:00", isClosed: false },
      { dayOfWeek: "THURSDAY", openTime: "11:00", closeTime: "23:00", isClosed: false },
      { dayOfWeek: "FRIDAY", openTime: "11:00", closeTime: "00:00", isClosed: false },
      { dayOfWeek: "SATURDAY", openTime: "11:00", closeTime: "00:00", isClosed: false },
      { dayOfWeek: "SUNDAY", openTime: "12:00", closeTime: "23:00", isClosed: false },
    ];

    for (const hour of hoursData) {
      await prisma.operatingHours.create({
        data: {
          businessId: greenLeaf.id,
          ...hour,
        },
      });
    }

    // Add services to Green Leaf
    console.log("Adding services to Green Leaf Restaurant...");
    await prisma.businessService.create({
      data: {
        businessId: greenLeaf.id,
        name: "Dine-In",
        description: "Comfortable seating for up to 80 guests",
        price: 0,
      },
    });

    await prisma.businessService.create({
      data: {
        businessId: greenLeaf.id,
        name: "Home Delivery",
        description: "Free delivery on orders above ₹500",
        price: 0,
      },
    });

    await prisma.businessService.create({
      data: {
        businessId: greenLeaf.id,
        name: "Private Events",
        description: "Catering and event management services",
        price: 5000,
      },
    });

    // Add reviews to Green Leaf
    console.log("Adding reviews to Green Leaf Restaurant...");
    await prisma.review.create({
      data: {
        businessId: greenLeaf.id,
        userId: reviewer1.id,
        rating: 5,
        comment: "Amazing food quality and excellent service. Highly recommended!",
      },
    });

    await prisma.review.create({
      data: {
        businessId: greenLeaf.id,
        userId: reviewer2.id,
        rating: 4,
        comment: "Great ambiance and delicious dishes. Bit pricey but worth it.",
      },
    });

    // Create second business: Fitness Pro Gym
    console.log("Creating Fitness Pro Gym...");
    const fitnessPro = await prisma.business.create({
      data: {
        name: "Fitness Pro Gym",
        slug: "fitness-pro-gym",
        description:
          "State-of-the-art fitness facility with certified trainers and modern equipment. Offers yoga, pilates, strength training, and cardio programs. Nutritionist on staff.",
        ownerId: owner.id,
        subcategoryId: gymSubcat.id,
        address: "789 Fitness Avenue",
        area: "Tech Park",
        city: "Chennai",
        state: "Tamil Nadu",
        pincode: "600096",
        latitude: 13.0965,
        longitude: 80.2489,
        phone: "+91-44-9876-5432",
        email: "info@fitnesspro.com",
        website: "https://fitnessprogym.com",
        verificationStatus: VerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        avgRating: 4.7,
        reviewCount: 2,
      },
    });

    // Add photo to Fitness Pro
    console.log("Adding photos to Fitness Pro Gym...");
    await prisma.businessPhoto.create({
      data: {
        businessId: fitnessPro.id,
        url: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800",
        caption: "Modern gym equipment and workout area",
        isPrimary: true,
      },
    });

    // Add operating hours to Fitness Pro
    console.log("Adding operating hours to Fitness Pro Gym...");
    const gymHours: Array<{
      dayOfWeek: DayOfWeek;
      openTime: string;
      closeTime: string;
      isClosed: boolean;
    }> = [
      { dayOfWeek: "MONDAY", openTime: "06:00", closeTime: "22:00", isClosed: false },
      { dayOfWeek: "TUESDAY", openTime: "06:00", closeTime: "22:00", isClosed: false },
      { dayOfWeek: "WEDNESDAY", openTime: "06:00", closeTime: "22:00", isClosed: false },
      { dayOfWeek: "THURSDAY", openTime: "06:00", closeTime: "22:00", isClosed: false },
      { dayOfWeek: "FRIDAY", openTime: "06:00", closeTime: "22:00", isClosed: false },
      { dayOfWeek: "SATURDAY", openTime: "07:00", closeTime: "20:00", isClosed: false },
      { dayOfWeek: "SUNDAY", openTime: "07:00", closeTime: "20:00", isClosed: false },
    ];

    for (const hour of gymHours) {
      await prisma.operatingHours.create({
        data: {
          businessId: fitnessPro.id,
          ...hour,
        },
      });
    }

    // Add services to Fitness Pro
    console.log("Adding services to Fitness Pro Gym...");
    await prisma.businessService.create({
      data: {
        businessId: fitnessPro.id,
        name: "Gym Membership",
        description: "Full access to all equipment and facilities",
        price: 3000,
      },
    });

    await prisma.businessService.create({
      data: {
        businessId: fitnessPro.id,
        name: "Personal Training",
        description: "One-on-one sessions with certified trainers",
        price: 500,
      },
    });

    await prisma.businessService.create({
      data: {
        businessId: fitnessPro.id,
        name: "Nutrition Consultation",
        description: "Personalized diet plans by certified nutritionist",
        price: 1000,
      },
    });

    // Add reviews to Fitness Pro
    console.log("Adding reviews to Fitness Pro Gym...");
    await prisma.review.create({
      data: {
        businessId: fitnessPro.id,
        userId: reviewer1.id,
        rating: 5,
        comment: "Excellent gym with great trainers and clean facilities!",
      },
    });

    await prisma.review.create({
      data: {
        businessId: fitnessPro.id,
        userId: reviewer2.id,
        rating: 4,
        comment: "Good equipment but gets crowded during peak hours.",
      },
    });

    console.log("✅ Database seeding completed successfully!");
    console.log(`\n📊 Created:`);
    console.log(`  - 1 owner user`);
    console.log(`  - 2 reviewer users`);
    console.log(`  - 2 categories`);
    console.log(`  - 2 subcategories`);
    console.log(`  - 2 businesses (Green Leaf Restaurant, Fitness Pro Gym)`);
    console.log(`  - 2 business photos`);
    console.log(`  - 14 operating hours`);
    console.log(`  - 6 business services`);
    console.log(`  - 4 reviews`);
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
