import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { AppError } from "../../utils/AppError";
import { asyncHandler } from "../../utils/asyncHandler";
import * as ordersService from "./orders.service";

export const consumerOrdersRouter = Router();

consumerOrdersRouter.post(
  "/",
  requireAuth,
  validateBody(ordersService.createConsumerOrderSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const order = await ordersService.createConsumerOrder(req.user.userId, req.body, req.ip);
    res.status(201).json(order);
  })
);

consumerOrdersRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const orders = await ordersService.listMyConsumerOrders(req.user.userId);
    res.json(orders);
  })
);

consumerOrdersRouter.patch(
  "/:orderId/status",
  requireAuth,
  validateBody(ordersService.updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await ordersService.updateConsumerOrderStatus(
      req.params.orderId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

export const bookingsRouter = Router();

bookingsRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const bookings = await ordersService.listMyBookings(req.user.userId);
    res.json(bookings);
  })
);

bookingsRouter.patch(
  "/:bookingId/status",
  requireAuth,
  validateBody(ordersService.updateBookingStatusSchema),
  asyncHandler(async (req, res) => {
    if (!req.user) throw AppError.unauthorized();
    const updated = await ordersService.updateBookingStatus(
      req.params.bookingId,
      req.user.userId,
      req.user.roles,
      req.body,
      req.ip
    );
    res.json(updated);
  })
);

