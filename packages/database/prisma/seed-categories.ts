import { PrismaClient } from "../generated/client";

export type CategorySeedDef = {
  name: string;
  slug: string;
  description: string;
  icon: string;
  subcategories: Array<{ name: string; slug: string }>;
};

export const CANONICAL_CATEGORIES: CategorySeedDef[] = [
  {
    name: "Clothing & Fashion",
    slug: "clothing-fashion",
    description: "Saree emporiums, men's wear, ethnic boutiques, kids apparel, and jewellery",
    icon: "shirt",
    subcategories: [
      { name: "Clothing & Apparel", slug: "clothing-apparel" },
      { name: "Men's & Formal Wear", slug: "mens-formal-wear" },
      { name: "Women's & Saree Emporiums", slug: "womens-sarees-ethnic" },
      { name: "Jewellery & Accessories", slug: "jewellery-accessories" },
    ],
  },
  {
    name: "Footwear & Shoes",
    slug: "footwear-shoes",
    description: "Sports shoes, formal leather footwear, chappals, and school shoes",
    icon: "footprints",
    subcategories: [
      { name: "Casual & Formal Shoes", slug: "footwear-shoes" },
      { name: "Sports & Ethnic Footwear", slug: "sports-formal-shoes" },
    ],
  },
  {
    name: "Salons & Beauty",
    slug: "salons-beauty",
    description: "Men's barber shops, unisex hair salons, beauty parlours, and bridal studios",
    icon: "scissors",
    subcategories: [
      { name: "Hair Salons & Barbers", slug: "salons-spas" },
      { name: "Beauty Parlours & Bridal", slug: "beauty-parlours" },
    ],
  },
  {
    name: "Food & Dining",
    slug: "food-dining",
    description: "Restaurants, family dining, cafés, bakeries, street food, and mithai shops",
    icon: "utensils",
    subcategories: [
      { name: "Restaurants", slug: "restaurants" },
      { name: "Family Dining", slug: "family-dining" },
      { name: "Cafés & Tea Stalls", slug: "cafes" },
      { name: "Street Food", slug: "street-food" },
      { name: "Fast Food", slug: "fast-food" },
      { name: "Bakeries & Cakes", slug: "bakeries" },
      { name: "Sweets & Desserts", slug: "sweets-desserts" },
      { name: "Fine Dining", slug: "fine-dining" },
      { name: "Breakfast", slug: "breakfast" },
    ],
  },
  {
    name: "Grocery & Daily Needs",
    slug: "grocery-kirana",
    description: "Kirana stores, supermarkets, dairy, fresh vegetables, and dry fruits",
    icon: "shopping-basket",
    subcategories: [
      { name: "Kirana Stores", slug: "kirana-stores" },
      { name: "Supermarkets", slug: "supermarkets" },
      { name: "Dairy & Fresh Produce", slug: "dairy-fresh-produce" },
      { name: "Organic & Dry Fruits", slug: "organic-dry-fruits" },
    ],
  },
  {
    name: "Electronics & Mobiles",
    slug: "electronics-mobiles",
    description: "Mobile stores, TVs, home appliances, laptops, and certified electronics repair",
    icon: "smartphone",
    subcategories: [
      { name: "Mobile Phones & Accessories", slug: "electronics-mobile" },
      { name: "Appliances, TVs & Laptops", slug: "appliances-electronics" },
      { name: "Mobile & Electronics Repair", slug: "mobile-repair" },
    ],
  },
  {
    name: "Healthcare & Wellness",
    slug: "health-wellness",
    description: "Hospitals, clinics, chemists, diagnostics, optical stores, and fitness gyms",
    icon: "heart-pulse",
    subcategories: [
      { name: "Hospitals & Nursing Homes", slug: "hospitals" },
      { name: "Clinics & Doctors", slug: "clinics" },
      { name: "Pharmacies & Medical", slug: "pharmacies" },
      { name: "Diagnostics & Pathology", slug: "diagnostics" },
      { name: "Opticals & Eye Care", slug: "opticals-eye-care" },
      { name: "Fitness, Sports & Yoga", slug: "gyms" },
    ],
  },
  {
    name: "Fuel & Gas Stations",
    slug: "fuel-gas-stations",
    description: "Petrol and diesel pumps, CNG stations, and EV charging points",
    icon: "fuel",
    subcategories: [
      { name: "Petrol & Diesel Pumps", slug: "petrol-pumps" },
      { name: "CNG & EV Charging", slug: "ev-charging" },
    ],
  },
  {
    name: "Automotive & Bike Services",
    slug: "automotive-services",
    description: "Two-wheeler garages, car service centres, puncture repair, and auto spares",
    icon: "wrench",
    subcategories: [
      { name: "Bike & Car Repair", slug: "auto-repair" },
      { name: "Auto Parts, Tyres & Batteries", slug: "auto-spares" },
    ],
  },
  {
    name: "Home & Living",
    slug: "home-living",
    description: "Furniture showrooms, hardware, building materials, plumbers, and electricians",
    icon: "sofa",
    subcategories: [
      { name: "Furniture & Furnishings", slug: "home-living" },
      { name: "Hardware & Construction", slug: "hardware-electricals" },
      { name: "Plumbers, Electricians & AC Repair", slug: "home-trades" },
    ],
  },
  {
    name: "Other Local Services",
    slug: "other-local-services",
    description: "Events, stationery, Maha e-Seva, parcel & travel, and verified B2B wholesale suppliers",
    icon: "grid",
    subcategories: [
      { name: "Events & Services", slug: "events-services" },
      { name: "Books & Stationery", slug: "books-stationery" },
      { name: "Public & Maha e-Seva", slug: "post-e-seva" },
      { name: "Transport & Travel", slug: "bus-travel" },
      { name: "Wholesale & B2B Trade", slug: "wholesale-produce" },
    ],
  },
];

// Maps overlapping / deprecated legacy subcategory slugs to unified clean canonical subcategory slugs
const LEGACY_SUBCATEGORY_REDIRECTS: Record<string, string> = {
  "footwear-jewellery": "footwear-shoes",
  "fitness-sports": "gyms",
  "yoga-fitness": "gyms",
  "appliance-repair": "mobile-repair",
  "plumbers": "home-trades",
  "cleaners": "home-trades",
  "electricians": "home-trades",
  "carpenters-painters": "home-trades",
  "banks-atms": "post-e-seva",
  "municipal-offices": "post-e-seva",
  "auto-taxi": "bus-travel",
  "courier-parcel": "bus-travel",
  "wholesale-packaging": "wholesale-produce",
  "wholesale-pharma": "wholesale-produce",
  "wholesale-grocery": "wholesale-produce",
};

export async function seedCategories(prisma: PrismaClient) {
  const canonicalSubBySlug = new Map<string, string>();

  // 1. Upsert all canonical parent categories and subcategories
  for (const cat of CANONICAL_CATEGORIES) {
    const dbCat = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description, icon: cat.icon },
      create: { name: cat.name, slug: cat.slug, description: cat.description, icon: cat.icon },
    });

    for (const sub of cat.subcategories) {
      // Find existing subcategory by slug across any old parent so reparenting preserves IDs cleanly
      const existingBySlug = await prisma.subcategory.findFirst({
        where: { slug: sub.slug },
      });

      let savedSub;
      if (existingBySlug) {
        savedSub = await prisma.subcategory.update({
          where: { id: existingBySlug.id },
          data: { name: sub.name, categoryId: dbCat.id },
        });
      } else {
        savedSub = await prisma.subcategory.create({
          data: { name: sub.name, slug: sub.slug, categoryId: dbCat.id },
        });
      }
      canonicalSubBySlug.set(sub.slug, savedSub.id);
    }
  }

  // 2. Safely migrate businesses from deprecated/overlapping subcategories to unified canonical slugs
  for (const [legacySlug, targetSlug] of Object.entries(LEGACY_SUBCATEGORY_REDIRECTS)) {
    const targetId = canonicalSubBySlug.get(targetSlug);
    if (!targetId) continue;

    const legacySubs = await prisma.subcategory.findMany({
      where: { slug: legacySlug },
      select: { id: true },
    });

    for (const legacySub of legacySubs) {
      await prisma.business.updateMany({
        where: { subcategoryId: legacySub.id },
        data: { subcategoryId: targetId },
      });
      await prisma.subcategory.delete({ where: { id: legacySub.id } }).catch(() => {
        // Ignore if concurrent dependency
      });
    }
  }

  // 3. Remove empty obsolete parent categories (e.g. old shopping-retail, petrol-auto, home-services)
  const canonicalCatSlugs = new Set(CANONICAL_CATEGORIES.map((c) => c.slug));
  const allCats = await prisma.category.findMany({
    include: { subcategories: { include: { _count: { select: { businesses: true } } } } },
  });

  for (const cat of allCats) {
    if (canonicalCatSlugs.has(cat.slug)) continue;
    const hasLinkedBusinesses = cat.subcategories.some((s) => s._count.businesses > 0);
    if (!hasLinkedBusinesses) {
      await prisma.subcategory.deleteMany({ where: { categoryId: cat.id } });
      await prisma.category.delete({ where: { id: cat.id } });
    }
  }
}

if (require.main === module) {
  const prisma = new PrismaClient();
  seedCategories(prisma)
    .then(() => {
      console.log(`Canonicalized ${CANONICAL_CATEGORIES.length} parent categories cleanly.`);
    })
    .catch((err) => {
      console.error("Category seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
