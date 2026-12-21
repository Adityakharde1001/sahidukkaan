import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { categoriesRouter } from "./modules/categories/categories.routes";
import { businessesRouter } from "./modules/businesses/businesses.routes";
import { savedRouter } from "./modules/saved/saved.routes";
import {
  adminClaimsRouter,
  enquiriesRouter,
  reportsRouter,
} from "./modules/engagement/engagement.routes";
import { bookingsRouter, consumerOrdersRouter } from "./modules/commerce/commerce.routes";
import { analyticsRouter } from "./modules/analytics/analytics.routes";
import { adminCampaignsRouter, offersRouter } from "./modules/promotions/promotions.routes";
import { wholesaleRouter } from "./modules/wholesale/wholesale.routes";
import { deliveryRouter } from "./modules/delivery/delivery.routes";
import { notificationsRouter } from "./modules/notifications/notifications.routes";
import { adminUsersRouter } from "./modules/auth/adminUsers.routes";
import { supportRouter } from "./modules/support/support.routes";
import { monetizationRouter } from "./modules/monetization/monetization.routes";

export interface CreateAppOptions {
  authRateLimitMax?: number;
}

export function createApp(options: CreateAppOptions = {}) {
  const instance = express();

  const corsOrigins = env.CORS_ORIGIN.split(",").map((origin) => origin.trim());

  instance.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  instance.use(
    cors({
      origin: corsOrigins,
      credentials: true,
    })
  );
  instance.use(express.json());
  if (env.NODE_ENV === "development") instance.use(morgan("dev"));

  const uploadsPath = env.UPLOADS_DIR
    ? path.resolve(env.UPLOADS_DIR)
    : path.resolve(process.cwd(), "uploads");
  instance.use("/uploads", express.static(uploadsPath));

  instance.get("/health", (_req, res) =>
    res.json({ status: "ok", timestamp: new Date().toISOString() })
  );

  instance.use("/api/auth", createAuthRouter({ authRateLimitMax: options.authRateLimitMax }));
  instance.use("/api/categories", categoriesRouter);
  instance.use("/api/businesses", businessesRouter);
  instance.use("/api/saved", savedRouter);
  instance.use("/api/enquiries", enquiriesRouter);
  instance.use("/api/reports", reportsRouter);
  instance.use("/api/admin/claims", adminClaimsRouter);
  instance.use("/api/admin/campaigns", adminCampaignsRouter);
  instance.use("/api/admin/users", adminUsersRouter);
  instance.use("/api/orders", consumerOrdersRouter);
  instance.use("/api/bookings", bookingsRouter);
  instance.use("/api/analytics", analyticsRouter);
  instance.use("/api/offers", offersRouter);
  instance.use("/api/wholesale", wholesaleRouter);
  instance.use("/api/delivery", deliveryRouter);
  instance.use("/api/notifications", notificationsRouter);
  instance.use("/api/support", supportRouter);
  instance.use("/api/monetization", monetizationRouter);

  instance.use(notFoundHandler);
  instance.use(errorHandler);

  return instance;
}

export const app = createApp();
