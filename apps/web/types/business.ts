export type BusinessPhoto = {
  id: string;
  businessId: string;
  url: string;
  caption?: string | null;
  isPrimary?: boolean;
  createdAt?: string;
};

export type OperatingHours = {
  id: string;
  businessId: string;
  dayOfWeek: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  openTime: string; // "09:00"
  closeTime: string; // "18:00"
  isClosed: boolean;
};

export type BusinessService = {
  id: string;
  businessId: string;
  name: string;
  description?: string | null;
  price?: number | null;
  createdAt?: string;
};

export type Review = {
  id: string;
  businessId: string;
  userId: string;
  rating: number; // 1-5
  comment?: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    fullName: string;
  };
};

export type Business = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  address: string;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  verifiedAt?: string | null;
  avgRating: number;
  reviewCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  owner?: {
    id: string;
    fullName: string;
  } | null;
  subcategory?: {
    id: string;
    name: string;
    category?: { id: string; name: string } | null;
  } | null;
  photos: BusinessPhoto[];
  hours: OperatingHours[];
  services: BusinessService[];
  reviews: Review[];
};

export type BusinessSearchResponse = {
  items: Business[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
