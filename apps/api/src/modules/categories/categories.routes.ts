import { Router } from "express";
import { Role } from "@sahidukkaan/database";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { asyncHandler } from "../../utils/asyncHandler";
import {
  createCategorySchema,
  createSubcategorySchema,
  updateCategorySchema,
  updateSubcategorySchema,
} from "./categories.schema";
import {
  createCategoryHandler,
  createSubcategoryHandler,
  deleteCategoryHandler,
  deleteSubcategoryHandler,
  listCategoriesHandler,
  updateCategoryHandler,
  updateSubcategoryHandler,
} from "./categories.controller";

export const categoriesRouter = Router();

categoriesRouter.get("/", asyncHandler(listCategoriesHandler));

categoriesRouter.post(
  "/",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(createCategorySchema),
  asyncHandler(createCategoryHandler)
);

categoriesRouter.patch(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(updateCategorySchema),
  asyncHandler(updateCategoryHandler)
);

categoriesRouter.delete(
  "/:id",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(deleteCategoryHandler)
);

categoriesRouter.post(
  "/:id/subcategories",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(createSubcategorySchema),
  asyncHandler(createSubcategoryHandler)
);

categoriesRouter.patch(
  "/subcategories/:subId",
  requireAuth,
  requireRole(Role.ADMIN),
  validateBody(updateSubcategorySchema),
  asyncHandler(updateSubcategoryHandler)
);

categoriesRouter.delete(
  "/subcategories/:subId",
  requireAuth,
  requireRole(Role.ADMIN),
  asyncHandler(deleteSubcategoryHandler)
);
