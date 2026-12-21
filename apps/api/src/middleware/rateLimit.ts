import { rateLimit } from "express-rate-limit";

export interface AuthRateLimitOptions {
  max?: number;
  windowMs?: number;
}

export interface PublicSubmissionRateLimitOptions {
  max?: number;
  windowMs?: number;
  message?: string;
}

/**
 * Prevents automated spam and flooding on public enquiry, report, and support forms.
 */
export function buildPublicSubmissionRateLimiter(options: PublicSubmissionRateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 15 * 60 * 1000;
  const max = options.max ?? 15;
  const message =
    options.message ?? "Too many submissions received from this network. Please wait a few minutes and try again.";

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message,
        },
      });
    },
  });
}

/**
 * Protects credential and registration endpoints against brute-force attacks.
 */
export function buildAuthRateLimiter(options: AuthRateLimitOptions = {}) {
  const windowMs = options.windowMs ?? 15 * 60 * 1000;
  const max = options.max ?? 25;

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many authentication attempts. Please wait a few minutes and try again.",
        },
      });
    },
  });
}

