import { Request, Response } from "express";
import { businessQuerySchema } from "./businesses.schema";
import * as businessesService from "./businesses.service";
import { AppError } from "../../utils/AppError";

export async function searchBusinessesHandler(req: Request, res: Response) {
  const query = businessQuerySchema.parse(req.query);
  const result = await businessesService.searchBusinesses(query);
  res.json(result);
}

export async function getBusinessHandler(req: Request, res: Response) {
  const business = await businessesService.getBusinessById(req.params.id);
  res.json(business);
}

export async function createBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const business = await businessesService.createBusiness(req.user.userId, req.body);
  res.status(201).json(business);
}

export async function updateBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const business = await businessesService.updateBusiness(req.params.id, req.user.userId, req.user.role, req.body);
  res.json(business);
}

export async function deactivateBusinessHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  await businessesService.deactivateBusiness(req.params.id, req.user.userId, req.user.role);
  res.status(204).send();
}

export async function verifyBusinessHandler(req: Request, res: Response) {
  const { status } = req.body as { status: "VERIFIED" | "REJECTED" };
  if (status !== "VERIFIED" && status !== "REJECTED") {
    throw AppError.badRequest("status must be VERIFIED or REJECTED");
  }
  const business = await businessesService.setVerificationStatus(req.params.id, status);
  res.json(business);
}
