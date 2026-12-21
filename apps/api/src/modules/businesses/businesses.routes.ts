import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { asyncHandler } from "../../utils/asyncHandler";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth";
import { buildPublicSubmissionRateLimiter } from "../../middleware/rateLimit";
import { uploadDocumentMiddleware, uploadPhotosMiddleware } from "../../middleware/upload";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { createBusinessSchema, updateBusinessSchema } from "./businesses.schema";
import {
  createBusinessHandler,
  deactivateBusinessHandler,
  getAdminAuditLogsHandler,
  getAdminBusinessesHandler,
  getBusinessHandler,
  getMyBusinessesHandler,
  getSearchSuggestionsHandler,
  searchBusinessesHandler,
  submitBusinessForReviewHandler,
  updateBusinessHandler,
  verifyBusinessHandler,
} from "./businesses.controller";
import {
  deletePhotoHandler,
  listPhotosHandler,
  setPrimaryPhotoHandler,
  uploadPhotosHandler,
} from "./photos.controller";
import {
  addMemberHandler,
  createBranchHandler,
  deleteBranchHandler,
  deleteDocumentHandler,
  listAdminDocumentsHandler,
  listBranchesHandler,
  listDocumentsHandler,
  listMembersHandler,
  removeMemberHandler,
  reviewDocumentHandler,
  updateBranchHandler,
  updateMemberHandler,
  uploadDocumentHandler,
} from "./workspace.controller";
import * as engagementService from "../engagement/engagement.service";
import * as catalogueService from "../commerce/catalogue.service";
import * as ordersService from "../commerce/orders.service";
import * as analyticsService from "../analytics/analytics.service";
import * as promotionsService from "../promotions/promotions.service";
import * as deliveryService from "../delivery/delivery.service";
import { reviewsRouter } from "../reviews/reviews.routes";

export const businessesRouter = Router();

const enquirySubmissionLimiter = buildPublicSubmissionRateLimiter({
  max: 20,
  message: "Too many enquiries sent from this network. Please wait a few minutes and try again.",
});

// Admin static queues (MUST precede /:id)
businessesRouter.get(
  "/admin/verifications",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(getAdminBusinessesHandler)
);
businessesRouter.get(
  "/admin/documents",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(listAdminDocumentsHandler)
);
businessesRouter.get(
  "/admin/audit-logs",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(getAdminAuditLogsHandler)
);

// Universal search suggestions & owner workspace listing (MUST precede /:id)
businessesRouter.get("/suggestions", asyncHandler(getSearchSuggestionsHandler));
businessesRouter.get("/mine", requireAuth, asyncHandler(getMyBusinessesHandler));

// Public discovery & optional-auth detail
businessesRouter.get("/", asyncHandler(searchBusinessesHandler));
businessesRouter.get("/:id", optionalAuth, asyncHandler(getBusinessHandler));

businessesRouter.post(
  "/",
  requireAuth,
  requireRole(Role.USER, Role.OWNER, Role.ADMIN, Role.SUPPLIER),
  validateBody(createBusinessSchema),
  asyncHandler(createBusinessHandler)
);

businessesRouter.patch(
  "/:id",
  requireAuth,
  validateBody(updateBusinessSchema),
  asyncHandler(updateBusinessHandler)
);

businessesRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.OWNER, Role.ADMIN),
  asyncHandler(deactivateBusinessHandler)
);

businessesRouter.patch(
  "/:id/verify",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(verifyBusinessHandler)
);

businessesRouter.post(
  "/:id/submit-review",
  requireAuth,
  asyncHandler(submitBusinessForReviewHandler)
);

// Photo management routes
businessesRouter.get("/:id/photos", optionalAuth, asyncHandler(listPhotosHandler));

businessesRouter.post(
  "/:id/photos",
  requireAuth,
  uploadPhotosMiddleware.array("photos", 10),
  asyncHandler(uploadPhotosHandler)
);

businessesRouter.delete(
  "/:id/photos/:photoId",
  requireAuth,
  asyncHandler(deletePhotoHandler)
);

businessesRouter.patch(
  "/:id/photos/:photoId/primary",
  requireAuth,
  asyncHandler(setPrimaryPhotoHandler)
);

// Branches management routes
businessesRouter.get("/:id/branches", optionalAuth, asyncHandler(listBranchesHandler));
businessesRouter.post(
  "/:id/branches",
  requireAuth,
  asyncHandler(createBranchHandler)
);
businessesRouter.patch(
  "/:id/branches/:branchId",
  requireAuth,
  asyncHandler(updateBranchHandler)
);
businessesRouter.delete(
  "/:id/branches/:branchId",
  requireAuth,
  asyncHandler(deleteBranchHandler)
);

// Team members management routes (Owner or Admin verified inside members.service)
businessesRouter.get("/:id/members", requireAuth, asyncHandler(listMembersHandler));
businessesRouter.post(
  "/:id/members",
  requireAuth,
  asyncHandler(addMemberHandler)
);
businessesRouter.patch(
  "/:id/members/:memberId",
  requireAuth,
  asyncHandler(updateMemberHandler)
);
businessesRouter.delete(
  "/:id/members/:memberId",
  requireAuth,
  asyncHandler(removeMemberHandler)
);

// Verification document routes
businessesRouter.get("/:id/documents", requireAuth, asyncHandler(listDocumentsHandler));
businessesRouter.post(
  "/:id/documents",
  requireAuth,
  uploadDocumentMiddleware.single("file"),
  asyncHandler(uploadDocumentHandler)
);
businessesRouter.delete(
  "/:id/documents/:docId",
  requireAuth,
  asyncHandler(deleteDocumentHandler)
);
businessesRouter.patch(
  "/:id/documents/:docId/review",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(reviewDocumentHandler)
);

// Customer Enquiries & Business Claims
businessesRouter.post(
  "/:id/enquiries",
  enquirySubmissionLimiter,
  optionalAuth,
  validateBody(engagementService.createEnquirySchema),
  asyncHandler(async (req, res) => {
    const enquiry = await engagementService.createBusinessEnquiry(
      req.params.id,
      req.body,
      req.user?.userId,
      req.ip
    );
    res.status(201).json(enquiry);
  })
);

businessesRouter.get(
  "/:id/enquiries",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const list = await engagementService.listBusinessEnquiries(
      req.params.id,
      req.user.userId,
      req.user.roles
    );
    res.json(list);
  })
);

businessesRouter.patch(
  "/:id/enquiries/:enquiryId/reply",
  requireAuth,
  validateBody(engagementService.replyEnquirySchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await engagementService.replyBusinessEnquiry(
      req.params.id,
      req.params.enquiryId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

businessesRouter.post(
  "/:id/claim",
  requireAuth,
  validateBody(engagementService.createClaimSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const claim = await engagementService.submitClaimRequest(
      req.params.id,
      req.user.userId,
      req.body,
      req.ip
    );
    res.status(201).json(claim);
  })
);

// Catalogue / Menu & Operating Hours routes (Stage D)
businessesRouter.get(
  "/:id/services",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const items = await catalogueService.listBusinessServices(req.params.id, req.user);
    res.json(items);
  })
);

businessesRouter.post(
  "/:id/services",
  requireAuth,
  validateBody(catalogueService.createServiceItemSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const item = await catalogueService.createBusinessServiceItem(
      req.params.id,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.status(201).json(item);
  })
);

businessesRouter.patch(
  "/:id/services/:serviceId",
  requireAuth,
  validateBody(catalogueService.updateServiceItemSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await catalogueService.updateBusinessServiceItem(
      req.params.id,
      req.params.serviceId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

businessesRouter.delete(
  "/:id/services/:serviceId",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const result = await catalogueService.deleteBusinessServiceItem(
      req.params.id,
      req.params.serviceId,
      req.user.userId,
      req.user.roles,
      req.ip
    );
    res.json(result);
  })
);

businessesRouter.put(
  "/:id/hours",
  requireAuth,
  validateBody(catalogueService.upsertHoursSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rows = await catalogueService.upsertBusinessOperatingHours(
      req.params.id,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(rows);
  })
);

businessesRouter.get(
  "/:id/orders",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const list = await ordersService.listBusinessOrders(
      req.params.id,
      req.user.userId,
      req.user.roles
    );
    res.json(list);
  })
);

businessesRouter.get(
  "/:id/booking-availability",
  asyncHandler(async (req, res) => {
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    const availability = await ordersService.getBookingAvailability(req.params.id, date);
    res.json(availability);
  })
);

businessesRouter.post(
  "/:id/bookings",
  requireAuth,
  validateBody(ordersService.createBookingSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const booking = await ordersService.createBookingRequest(
      req.params.id,
      req.user.userId,
      req.body,
      req.ip
    );
    res.status(201).json(booking);
  })
);

businessesRouter.get(
  "/:id/bookings",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const bookings = await ordersService.listBusinessBookings(
      req.params.id,
      req.user.userId,
      req.user.roles
    );
    res.json(bookings);
  })
);

businessesRouter.get(
  "/:id/analytics",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const days = Number(req.query.days || 30);
    const summary = await analyticsService.getBusinessAnalyticsSummary(
      req.params.id,
      req.user.userId,
      req.user.roles,
      Number.isFinite(days) ? days : 30
    );
    res.json(summary);
  })
);

businessesRouter.post(
  "/:id/campaigns",
  requireAuth,
  validateBody(promotionsService.createCampaignSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const cmp = await promotionsService.createPromotionCampaign(
      req.params.id,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.status(201).json(cmp);
  })
);

businessesRouter.get(
  "/:id/campaigns",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rows = await promotionsService.listBusinessCampaigns(
      req.params.id,
      req.user.userId,
      req.user.roles
    );
    res.json(rows);
  })
);

businessesRouter.post(
  "/:id/orders/:orderId/dispatch",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const assignment = await deliveryService.dispatchConsumerOrderToPool(
      req.params.id,
      req.params.orderId,
      req.user.userId,
      req.user.roles,
      req.ip
    );
    res.status(201).json(assignment);
  })
);

// nested: /api/businesses/:businessId/reviews
businessesRouter.use("/:businessId/reviews", reviewsRouter);
