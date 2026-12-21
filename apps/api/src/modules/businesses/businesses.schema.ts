import { z } from "zod";

export const businessTypeEnum = z.enum([
  "RETAIL",
  "FOOD",
  "SERVICE",
  "WHOLESALER",
  "HYBRID",
]);

export const documentTypeEnum = z.enum([
  "GST_CERTIFICATE",
  "FSSAI_LICENSE",
  "SHOP_ACT_LICENSE",
  "TRADE_LICENSE",
  "OWNER_ID_PROOF",
  "ADDRESS_PROOF",
  "OTHER",
]);

export const businessMemberRoleEnum = z.enum([
  "OWNER",
  "MANAGER",
  "STAFF",
  "CHEF",
  "ACCOUNTANT",
]);

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(2000).optional(),
  subcategoryId: z.string().uuid(),
  businessType: businessTypeEnum.optional().default("RETAIL"),
  supportsOrdering: z.boolean().optional().default(false),
  supportsBookings: z.boolean().optional().default(false),
  supportsWholesale: z.boolean().optional().default(false),
  supportsDelivery: z.boolean().optional().default(false),
  gstNumber: z.string().trim().max(25).optional().or(z.literal("")),
  fssaiNumber: z.string().trim().max(25).optional().or(z.literal("")),
  cuisineTypes: z.array(z.string().trim().min(1).max(50)).max(12).optional().default([]),
  priceBand: z.coerce.number().int().min(1).max(4).optional(),
  address: z.string().trim().min(3),
  area: z.string().trim().min(2),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  pincode: z.string().trim().min(4).max(10),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  phone: z.string().trim().min(10).max(15).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  website: z.string().trim().url().optional().or(z.literal("")),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export const verifyBusinessSchema = z.object({
  status: z.enum(["PENDING", "VERIFIED", "REJECTED", "SUSPENDED"]),
  reason: z.string().trim().max(500).optional(),
});

export const businessQuerySchema = z.object({
  search: z.string().optional(),
  subcategoryId: z.string().uuid().optional(),
  subcategorySlug: z.string().optional(),
  categorySlug: z.string().optional(),
  businessType: businessTypeEnum.optional(),
  city: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.1).max(200).optional(),
  sort: z.enum(["relevance", "nearest", "rating", "reviews", "newest"]).default("relevance"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const createBranchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  isPrimary: z.boolean().optional().default(false),
  address: z.string().trim().min(3),
  area: z.string().trim().min(2),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  pincode: z.string().trim().min(4).max(10),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  phone: z.string().trim().min(10).max(15).optional().or(z.literal("")),
});

export const updateBranchSchema = createBranchSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const addMemberSchema = z.object({
  email: z.string().trim().email(),
  memberRole: z.enum(["MANAGER", "STAFF", "CHEF", "ACCOUNTANT"]).default("STAFF"),
  canManageCatalogue: z.boolean().optional().default(false),
  canManageOrders: z.boolean().optional().default(true),
  canManagePromotions: z.boolean().optional().default(false),
});

export const updateMemberSchema = z.object({
  memberRole: z.enum(["MANAGER", "STAFF", "CHEF", "ACCOUNTANT"]).optional(),
  canManageCatalogue: z.boolean().optional(),
  canManageOrders: z.boolean().optional(),
  canManagePromotions: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const uploadDocumentBodySchema = z.object({
  documentType: documentTypeEnum,
  title: z.string().trim().min(2).max(140),
  documentNumber: z.string().trim().max(60).optional(),
});

export const reviewDocumentSchema = z.object({
  status: z.enum(["VERIFIED", "REJECTED"]),
  reviewerNotes: z.string().trim().max(500).optional(),
});

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
export type VerifyBusinessInput = z.infer<typeof verifyBusinessSchema>;
export type BusinessQuery = z.infer<typeof businessQuerySchema>;
export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type UploadDocumentBodyInput = z.infer<typeof uploadDocumentBodySchema>;
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;
