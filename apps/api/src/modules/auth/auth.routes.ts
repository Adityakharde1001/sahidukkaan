import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { optionalAuth, requireAuth } from "../../middleware/auth";
import { buildAuthRateLimiter } from "../../middleware/rateLimit";
import { validateBody } from "../../middleware/validate";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  otpRequestSchema,
  otpVerifySchema,
  resetPasswordSchema,
  signupSchema,
  updateProfileSchema,
} from "./auth.schema";
import {
  capabilitiesHandler,
  changePasswordHandler,
  forgotPasswordHandler,
  getMeHandler,
  loginHandler,
  logoutHandler,
  otpRequestHandler,
  otpVerifyHandler,
  resetPasswordHandler,
  signupHandler,
  updateMeHandler,
} from "./auth.controller";

export function createAuthRouter(options?: { authRateLimitMax?: number }) {
  const router = Router();
  const authLimiter = buildAuthRateLimiter({ max: options?.authRateLimitMax });

  router.get("/capabilities", asyncHandler(capabilitiesHandler));
  router.post("/signup", authLimiter, validateBody(signupSchema), asyncHandler(signupHandler));
  router.post("/login", authLimiter, validateBody(loginSchema), asyncHandler(loginHandler));
  router.post(
    "/forgot-password",
    authLimiter,
    validateBody(forgotPasswordSchema),
    asyncHandler(forgotPasswordHandler)
  );
  router.post(
    "/reset-password",
    authLimiter,
    validateBody(resetPasswordSchema),
    asyncHandler(resetPasswordHandler)
  );
  router.post(
    "/otp/request",
    authLimiter,
    optionalAuth,
    validateBody(otpRequestSchema),
    asyncHandler(otpRequestHandler)
  );
  router.post(
    "/otp/verify",
    authLimiter,
    validateBody(otpVerifySchema),
    asyncHandler(otpVerifyHandler)
  );
  router.get("/me", requireAuth, asyncHandler(getMeHandler));
  router.patch("/me", requireAuth, validateBody(updateProfileSchema), asyncHandler(updateMeHandler));
  router.post(
    "/change-password",
    authLimiter,
    requireAuth,
    validateBody(changePasswordSchema),
    asyncHandler(changePasswordHandler)
  );
  router.post("/logout", requireAuth, asyncHandler(logoutHandler));

  return router;
}

export const authRouter = createAuthRouter();
