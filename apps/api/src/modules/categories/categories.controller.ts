import { Request, Response } from "express";
import * as categoriesService from "./categories.service";

export async function listCategoriesHandler(req: Request, res: Response) {
  const categories = await categoriesService.listCategoriesWithSubcategories();
  res.json(categories);
}
