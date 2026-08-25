import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { listCategoriesHandler } from "./categories.controller";

export const categoriesRouter = Router();

categoriesRouter.get("/", asyncHandler(listCategoriesHandler));
