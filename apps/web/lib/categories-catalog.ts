export type MarketplaceCategoryDef = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  href: string;
  image?: string;
  iconKey:
    | "hanger"
    | "shoe"
    | "scissors"
    | "food"
    | "cart"
    | "devices"
    | "medical"
    | "fuel"
    | "wrench"
    | "sofa"
    | "grid"
    | "gem"
    | "plus"
    | "glasses"
    | "appliance"
    | "cake"
    | "tools"
    | "dumbbell"
    | "calendar";
  categorySlug?: string;
  subcategorySlug?: string;
  searchKeywords: string[];
  kind: "primary" | "secondary";
};

export const PRIMARY_MARKETPLACE_CATEGORIES: MarketplaceCategoryDef[] = [
  {
    slug: "clothing-fashion",
    title: "Clothing & Fashion",
    shortTitle: "Clothing & Fashion",
    description: "Saree showrooms, menswear, ethnic boutiques, kidswear, and tailors near you.",
    href: "/categories/clothing-fashion",
    image: "/images/categories/clothing-fashion.jpg",
    iconKey: "hanger",
    subcategorySlug: "clothing-apparel",
    searchKeywords: ["Clothing", "Saree", "Fashion", "Shirt", "Apparel"],
    kind: "primary",
  },
  {
    slug: "footwear-shoes",
    title: "Footwear & Shoes",
    shortTitle: "Footwear & Shoes",
    description: "Sports shoes, formal leather footwear, sandals, and local footwear stores.",
    href: "/categories/footwear-shoes",
    image: "/images/categories/footwear-shoes.jpg",
    iconKey: "shoe",
    subcategorySlug: "footwear-shoes",
    searchKeywords: ["Footwear", "Shoes", "Sports shoes", "Sandals"],
    kind: "primary",
  },
  {
    slug: "salons-beauty",
    title: "Salons & Beauty",
    shortTitle: "Salons & Beauty",
    description: "Haircuts, grooming lounges, bridal makeup studios, spas, and skincare clinics.",
    href: "/categories/salons-beauty",
    image: "/images/categories/salons-beauty.jpg",
    iconKey: "scissors",
    subcategorySlug: "salons-spas",
    searchKeywords: ["Salon", "Barber", "Haircut", "Spa", "Beauty"],
    kind: "primary",
  },
  {
    slug: "food-dining",
    title: "Food & Dining",
    shortTitle: "Food & Dining",
    description: "Verified restaurants, family dining, biryani joints, cafés, street food, and menus.",
    href: "/food",
    image: "/images/categories/food-dining.jpg",
    iconKey: "food",
    categorySlug: "food-dining",
    searchKeywords: ["Restaurants", "Biryani", "Cafe", "Food", "Dining"],
    kind: "primary",
  },
  {
    slug: "grocery-daily-needs",
    title: "Grocery & Daily Needs",
    shortTitle: "Grocery & Daily Needs",
    description: "Kirana stores, supermarkets, fresh vegetables, dairy booths, and daily essentials.",
    href: "/categories/grocery-daily-needs",
    image: "/images/categories/grocery-daily-needs.jpg",
    iconKey: "cart",
    categorySlug: "grocery-kirana",
    searchKeywords: ["Grocery", "Kirana", "Supermarket", "Vegetables", "Dairy"],
    kind: "primary",
  },
  {
    slug: "electronics-mobiles",
    title: "Electronics & Mobiles",
    shortTitle: "Electronics & Mobiles",
    description: "Mobile shops, laptop & screen repair centres, computer accessories, and audio.",
    href: "/categories/electronics-mobiles",
    image: "/images/categories/electronics-mobiles.jpg",
    iconKey: "devices",
    subcategorySlug: "electronics-mobile",
    searchKeywords: ["Mobile", "Laptop", "Electronics", "Repair", "Phone"],
    kind: "primary",
  },
  {
    slug: "healthcare-wellness",
    title: "Healthcare & Wellness",
    shortTitle: "Healthcare & Wellness",
    description: "Multi-speciality hospitals, family clinics, diagnostic labs, dental care, and wellness.",
    href: "/categories/healthcare-wellness",
    image: "/images/categories/healthcare-wellness.jpg",
    iconKey: "medical",
    categorySlug: "health-wellness",
    searchKeywords: ["Hospital", "Clinic", "Doctor", "Diagnostic", "Healthcare"],
    kind: "primary",
  },
  {
    slug: "fuel-gas-stations",
    title: "Fuel & Gas Stations",
    shortTitle: "Fuel & Gas Stations",
    description: "Petrol pumps, CNG outlets, EV fast-charging bays, and 24-hour highway stations.",
    href: "/categories/fuel-gas-stations",
    image: "/images/categories/fuel-gas-stations.jpg",
    iconKey: "fuel",
    subcategorySlug: "petrol-pumps",
    searchKeywords: ["Petrol", "Diesel", "Fuel", "CNG", "EV Charging"],
    kind: "primary",
  },
  {
    slug: "automotive-bike-services",
    title: "Automotive & Bike Services",
    shortTitle: "Automotive & Bike Services",
    description: "Car service centres, two-wheeler garages, tyre care, spare parts, and detailing.",
    href: "/categories/automotive-bike-services",
    image: "/images/categories/automotive-bike-services.jpg",
    iconKey: "wrench",
    subcategorySlug: "auto-repair",
    searchKeywords: ["Auto", "Bike", "Car", "Garage", "Mechanic"],
    kind: "primary",
  },
  {
    slug: "home-living",
    title: "Home & Living",
    shortTitle: "Home & Living",
    description: "Furniture showrooms, home décor, furnishings, modular kitchens, and interior needs.",
    href: "/categories/home-living",
    image: "/images/categories/home-living.jpg",
    iconKey: "sofa",
    subcategorySlug: "home-living",
    searchKeywords: ["Furniture", "Sofa", "Home", "Decor", "Mattress"],
    kind: "primary",
  },
  {
    slug: "more-categories",
    title: "More Categories",
    shortTitle: "More Categories",
    description: "Explore the complete SahiDukkaan directory of local services, trades, and wholesale.",
    href: "/categories",
    iconKey: "grid",
    searchKeywords: [],
    kind: "primary",
  },
];

export const SECONDARY_MARKETPLACE_SHORTCUTS: MarketplaceCategoryDef[] = [
  {
    slug: "jewellery-accessories",
    title: "Jewellery & Accessories",
    shortTitle: "Jewellery & Accessories",
    description: "Gold, silver, imitation jewellery, bridal sets, and watches.",
    href: "/categories/jewellery-accessories",
    image: "/images/categories/jewellery-accessories.jpg",
    iconKey: "gem",
    subcategorySlug: "jewellery-accessories",
    searchKeywords: ["Jewellery", "Gold", "Silver", "Bangles", "Accessories"],
    kind: "secondary",
  },
  {
    slug: "pharmacy-medical",
    title: "Pharmacy & Medical",
    shortTitle: "Pharmacy & Medical",
    description: "24/7 chemist shops, surgical supplies, and prescription pharmacies.",
    href: "/categories/pharmacy-medical",
    image: "/images/categories/pharmacy-medical.jpg",
    iconKey: "plus",
    subcategorySlug: "pharmacies",
    searchKeywords: ["Pharmacy", "Medical", "Chemist", "Medicine"],
    kind: "secondary",
  },
  {
    slug: "opticals-eye-care",
    title: "Opticals & Eye Care",
    shortTitle: "Opticals & Eye Care",
    description: "Prescription spectacles, sunglasses, contact lenses, and optometry clinics.",
    href: "/categories/opticals-eye-care",
    image: "/images/categories/opticals-eye-care.jpg",
    iconKey: "glasses",
    subcategorySlug: "opticals-eye-care",
    searchKeywords: ["Opticals", "Glasses", "Eye", "Specs", "Lens"],
    kind: "secondary",
  },
  {
    slug: "appliances-electronics",
    title: "Appliances & Electronics",
    shortTitle: "Appliances & Electronics",
    description: "TVs, refrigerators, AC showrooms, washing machines, and authorised repair.",
    href: "/categories/appliances-electronics",
    image: "/images/categories/appliances-electronics.jpg",
    iconKey: "appliance",
    subcategorySlug: "appliances-electronics",
    searchKeywords: ["Appliances", "Refrigerator", "TV", "AC", "Washing Machine"],
    kind: "secondary",
  },
  {
    slug: "bakery-cakes",
    title: "Bakery & Cakes",
    shortTitle: "Bakery & Cakes",
    description: "Freshly baked birthday cakes, pastries, breads, cookies, and confectioneries.",
    href: "/categories/bakery-cakes",
    image: "/images/categories/food-dining.jpg",
    iconKey: "cake",
    subcategorySlug: "bakeries",
    searchKeywords: ["Bakery", "Cake", "Pastry", "Sweets", "Bread"],
    kind: "secondary",
  },
  {
    slug: "hardware-construction",
    title: "Hardware & Construction",
    shortTitle: "Hardware & Construction",
    description: "Tools, paints, sanitaryware, cement, electrical fittings, and building materials.",
    href: "/categories/hardware-construction",
    image: "/images/categories/hardware-construction.jpg",
    iconKey: "tools",
    subcategorySlug: "hardware-electricals",
    searchKeywords: ["Hardware", "Paint", "Tools", "Construction", "Electrical"],
    kind: "secondary",
  },
  {
    slug: "fitness-sports",
    title: "Fitness & Sports",
    shortTitle: "Fitness & Sports",
    description: "Gyms, crossfit studios, yoga classes, nutrition shops, and sports equipment.",
    href: "/categories/fitness-sports",
    image: "/images/categories/fitness-sports.jpg",
    iconKey: "dumbbell",
    subcategorySlug: "gyms",
    searchKeywords: ["Gym", "Fitness", "Yoga", "Sports"],
    kind: "secondary",
  },
  {
    slug: "events-services",
    title: "Events & Services",
    shortTitle: "Events & Services",
    description: "Caterers, photographers, decorators, event planners, and essential home trades.",
    href: "/categories/events-services",
    image: "/images/categories/home-living.jpg",
    iconKey: "calendar",
    subcategorySlug: "events-services",
    searchKeywords: ["Events", "Catering", "Photography", "Decor", "Service"],
    kind: "secondary",
  },
];

export const ALL_MARKETPLACE_CATEGORIES: MarketplaceCategoryDef[] = [
  ...PRIMARY_MARKETPLACE_CATEGORIES.filter((c) => c.slug !== "more-categories"),
  ...SECONDARY_MARKETPLACE_SHORTCUTS,
];

export function findCategoryBySlug(slug: string): MarketplaceCategoryDef | undefined {
  return ALL_MARKETPLACE_CATEGORIES.find((c) => c.slug === slug);
}
