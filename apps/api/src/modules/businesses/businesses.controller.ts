import { Request, Response } from "express";
import { businessQuerySchema, verifyBusinessSchema } from "./businesses.schema";
import * as businessesService from "./businesses.service";
import { AppError } from "../../utils/AppError";

export async function searchBusinessesHandler(req: Request, res: Response) {
  const query = businessQuerySchema.parse(req.query);
  const result = await businessesService.searchBusinesses(query);
  res.json(result);
}

export async function getSearchSuggestionsHandler(req: Request, res: Response) {
  const q = typeof req.query.q === "string" ? req.query.q : "";
  const city = typeof req.query.city === "string" ? req.query.city : undefined;
  const result = await businessesService.getSearchSuggestions(q, city);
  res.json(result);
}

export async function getMyBusinessesHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const businesses = await businessesService.getMyBusinesses(req.user.userId);
  res.json(businesses);
}

export async function getBusinessHandler(req: Request, res: Response) {
  const business = await businessesService.getBusinessById(req.params.id, req.user);
  res.json(business);
}

export async function createBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const business = await businessesService.createBusiness(req.user.userId, req.body, req.ip);
  res.status(201).json(business);
}

export async function updateBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const business = await businessesService.updateBusiness(
    req.params.id,
    req.user.userId,
    req.user.roles,
    req.body,
    req.ip
  );
  res.json(business);
}

export async function deactivateBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  await businessesService.deactivateBusiness(
    req.params.id,
    req.user.userId,
    req.user.roles,
    req.ip
  );
  res.status(204).send();
}

export async function verifyBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const parsed = verifyBusinessSchema.parse(req.body);
  const business = await businessesService.setVerificationStatus(
    req.params.id,
    parsed,
    req.user.userId,
    req.ip
  );
  res.json(business);
}

export async function submitBusinessForReviewHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const business = await businessesService.submitForReview(
    req.params.id,
    req.user.userId,
    req.user.roles,
    req.ip
  );
  res.json(business);
}

export async function getAdminBusinessesHandler(req: Request, res: Response) {
  const rawStatus = req.query.status as string | undefined;
  const status =
    rawStatus === "SUBMITTED" ||
    rawStatus === "PENDING" ||
    rawStatus === "VERIFIED" ||
    rawStatus === "REJECTED" ||
    rawStatus === "SUSPENDED"
      ? rawStatus
      : undefined;
  const businesses = await businessesService.getAdminBusinesses(status);
  res.json(businesses);
}

export async function getAdminAuditLogsHandler(req: Request, res: Response) {
  const limit = req.query.limit ? Number(req.query.limit) : 60;
  const logs = await businessesService.getAdminAuditLogs(Number.isFinite(limit) ? limit : 60);
  res.json(logs);
}
