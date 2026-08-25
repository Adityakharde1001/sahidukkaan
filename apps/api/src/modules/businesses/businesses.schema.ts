import { z } from "zod";

export const createBusinessSchema = z.object({
  name: z.string().min(2).max(150),
  description: z.string().max(2000).optional(),
  subcategoryId: z.string().uuid(),
  address: z.string().min(3),
  area: z.string().min(2),
  city: z.string().min(2),
  state: z.string().min(2),
  pincode: z.string().min(4).max(10),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  phone: z.string().min(10).max(15).optional(),
  email: z.string().email().optional(),
  website: z.string().url().optional(),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export const businessQuerySchema = z.object({
  search: z.string().optional(),
  subcategoryId: z.string().uuid().optional(),
  city: z.string().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
export type BusinessQuery = z.infer<typeof businessQuerySchema>;
