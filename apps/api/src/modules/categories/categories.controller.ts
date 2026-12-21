import { Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import * as categoriesService from "./categories.service";

export async function listCategoriesHandler(_req: Request, res: Response) {
  const categories = await categoriesService.listCategoriesWithSubcategories();
  res.json(categories);
}

export async function createCategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const created = await categoriesService.createCategory(req.body, req.user.userId, req.ip);
  res.status(201).json(created);
}

export async function updateCategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const updated = await categoriesService.updateCategory(
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json(updated);
}

export async function deleteCategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await categoriesService.deleteCategory(req.params.id, req.user.userId, req.ip);
  res.json(result);
}

export async function createSubcategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const created = await categoriesService.createSubcategory(
    req.params.id,
    req.body,
    req.user.userId,
    req.ip
  );
  res.status(201).json(created);
}

export async function updateSubcategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const updated = await categoriesService.updateSubcategory(
    req.params.subId,
    req.body,
    req.user.userId,
    req.ip
  );
  res.json(updated);
}

export async function deleteSubcategoryHandler(req: Request, res: Response) {
  if (!req.user) throw AppError.unauthorized();
  const result = await categoriesService.deleteSubcategory(req.params.subId, req.user.userId, req.ip);
  res.json(result);
}
