import { z } from "zod";

export const signupSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  phone: z.string().trim().min(10).max(15).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: z.string().trim().min(10).max(15).nullable().optional().or(z.literal("")),
    city: z.string().trim().min(2).max(80).nullable().optional().or(z.literal("")),
    state: z.string().trim().min(2).max(80).nullable().optional().or(z.literal("")),
    preferredLanguage: z.enum(["en", "hi", "mr"]).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "At least one profile field is required",
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(200),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const otpRequestSchema = z.object({
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Valid 10-15 digit phone number required"),
  purpose: z.enum(["LOGIN", "VERIFY_PHONE"]).default("LOGIN"),
});

export const otpVerifySchema = z.object({
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Valid phone number required"),
  otp: z.string().trim().regex(/^\d{4,8}$/, "Valid OTP code required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
