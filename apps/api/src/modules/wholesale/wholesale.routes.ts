import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as wholesaleService from "./wholesale.service";

export const wholesaleRouter = Router();

wholesaleRouter.get(
  "/suppliers",
  asyncHandler(async (req, res) => {
    const list = await wholesaleService.listVerifiedSuppliers({
      city: typeof req.query.city === "string" ? req.query.city : undefined,
      search: typeof req.query.search === "string" ? req.query.search : undefined,
    });
    res.json(list);
  })
);

wholesaleRouter.post(
  "/suppliers/onboard",
  requireAuth,
  validateBody(wholesaleService.onboardSupplierSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const profile = await wholesaleService.onboardSupplier(
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.status(201).json(profile);
  })
);

wholesaleRouter.get(
  "/admin/suppliers",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const list = await wholesaleService.listAdminSuppliers();
    res.json(list);
  })
);

wholesaleRouter.patch(
  "/suppliers/:businessId/verify",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(wholesaleService.verifySupplierSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await wholesaleService.verifySupplierProfile(
      req.params.businessId,
      req.user.userId,
      req.body.status,
      req.ip
    );
    res.json(updated);
  })
);

wholesaleRouter.get(
  "/products",
  asyncHandler(async (req, res) => {
    const rows = await wholesaleService.listWholesaleProducts({
      search: typeof req.query.search === "string" ? req.query.search : undefined,
      businessId: typeof req.query.businessId === "string" ? req.query.businessId : undefined,
      categoryName: typeof req.query.categoryName === "string" ? req.query.categoryName : undefined,
    });
    res.json(rows);
  })
);

wholesaleRouter.post(
  "/products",
  requireAuth,
  validateBody(wholesaleService.createWholesaleProductSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const product = await wholesaleService.createWholesaleProduct(
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.status(201).json(product);
  })
);

wholesaleRouter.patch(
  "/products/:productId",
  requireAuth,
  validateBody(wholesaleService.updateWholesaleProductSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const product = await wholesaleService.updateWholesaleProduct(
      req.params.productId,
      req.user.userId,
      req.user.roles,
      req.body
    );
    res.json(product);
  })
);

wholesaleRouter.post(
  "/rfqs",
  requireAuth,
  validateBody(wholesaleService.createRfqSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const rfq = await wholesaleService.createQuotationRequest(req.user.userId, req.body, req.ip);
    res.status(201).json(rfq);
  })
);

wholesaleRouter.get(
  "/rfqs/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const data = await wholesaleService.listMyRfqs(req.user.userId);
    res.json(data);
  })
);

wholesaleRouter.post(
  "/rfqs/:rfqId/negotiate",
  requireAuth,
  validateBody(wholesaleService.negotiateRfqSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await wholesaleService.negotiateRfq(
      req.params.rfqId,
      req.user.userId,
      req.user.roles,
      req.body
    );
    res.json(updated);
  })
);

wholesaleRouter.patch(
  "/rfqs/:rfqId/decision",
  requireAuth,
  validateBody(wholesaleService.decideRfqSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const result = await wholesaleService.decideRfq(
      req.params.rfqId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(result);
  })
);

wholesaleRouter.get(
  "/orders/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const data = await wholesaleService.listMyWholesaleOrders(req.user.userId);
    res.json(data);
  })
);

wholesaleRouter.patch(
  "/orders/:orderId/status",
  requireAuth,
  validateBody(wholesaleService.updateWholesaleOrderSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await wholesaleService.updateWholesaleOrderStatus(
      req.params.orderId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

wholesaleRouter.post(
  "/disputes",
  requireAuth,
  validateBody(wholesaleService.createDisputeSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const dispute = await wholesaleService.createTradeDispute(req.user.userId, req.body, req.ip);
    res.status(201).json(dispute);
  })
);

wholesaleRouter.get(
  "/admin/disputes",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(async (_req, res) => {
    const list = await wholesaleService.listAdminDisputes();
    res.json(list);
  })
);

wholesaleRouter.patch(
  "/admin/disputes/:disputeId",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(wholesaleService.resolveDisputeSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await wholesaleService.resolveAdminDispute(
      req.params.disputeId,
      req.user.userId,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

