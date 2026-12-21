import { prisma } from "@sahidukkaan/database";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import {
  CreateCategoryInput,
  CreateSubcategoryInput,
  UpdateCategoryInput,
  UpdateSubcategoryInput,
} from "./categories.schema";

function toSlug(name: string, provided?: string): string {
  const base = (provided || name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return base || `cat-${Date.now()}`;
}

export async function listCategoriesWithSubcategories() {
  return prisma.category.findMany({
    include: { subcategories: { orderBy: { name: "asc" } } },
    orderBy: { name: "asc" },
  });
}

export async function createCategory(input: CreateCategoryInput, actorId: string, ipAddress?: string) {
  const slug = toSlug(input.name, input.slug);
  const existing = await prisma.category.findFirst({
    where: {
      OR: [{ slug }, { name: { equals: input.name, mode: "insensitive" } }],
    },
  });
  if (existing) {
    throw AppError.conflict("Category name or slug already exists", "CATEGORY_EXISTS");
  }

  const created = await prisma.category.create({
    data: {
      name: input.name,
      slug,
      description: input.description,
      icon: input.icon,
    },
    include: { subcategories: true },
  });

  await recordAuditLog({
    actorId,
    action: "CATEGORY_CREATED",
    targetType: "Category",
    targetId: created.id,
    metadata: { name: created.name, slug: created.slug },
    ipAddress,
  });

  return created;
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorId: string,
  ipAddress?: string
) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw AppError.notFound("Category not found");

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.slug ? { slug: toSlug(input.slug, input.slug) } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
    },
    include: { subcategories: { orderBy: { name: "asc" } } },
  });

  await recordAuditLog({
    actorId,
    action: "CATEGORY_UPDATED",
    targetType: "Category",
    targetId: id,
    metadata: { name: updated.name },
    ipAddress,
  });

  return updated;
}

export async function deleteCategory(id: string, actorId: string, ipAddress?: string) {
  const inUseCount = await prisma.business.count({
    where: { subcategory: { categoryId: id } },
  });
  if (inUseCount > 0) {
    throw AppError.conflict(
      `Cannot delete category while ${inUseCount} business(es) use its subcategories`,
      "CATEGORY_IN_USE"
    );
  }

  const deleted = await prisma.category.delete({ where: { id } });

  await recordAuditLog({
    actorId,
    action: "CATEGORY_DELETED",
    targetType: "Category",
    targetId: id,
    metadata: { name: deleted.name },
    ipAddress,
  });

  return { success: true };
}

export async function createSubcategory(
  categoryId: string,
  input: CreateSubcategoryInput,
  actorId: string,
  ipAddress?: string
) {
  const parent = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!parent) throw AppError.notFound("Parent category not found");

  const slug = toSlug(input.name, input.slug);
  const conflict = await prisma.subcategory.findUnique({
    where: { categoryId_slug: { categoryId, slug } },
  });
  if (conflict) {
    throw AppError.conflict("Subcategory already exists in this category", "SUBCATEGORY_EXISTS");
  }

  const created = await prisma.subcategory.create({
    data: {
      categoryId,
      name: input.name,
      slug,
      description: input.description,
    },
  });

  await recordAuditLog({
    actorId,
    action: "SUBCATEGORY_CREATED",
    targetType: "Subcategory",
    targetId: created.id,
    metadata: { categoryId, name: created.name, slug: created.slug },
    ipAddress,
  });

  return created;
}

export async function updateSubcategory(
  subId: string,
  input: UpdateSubcategoryInput,
  actorId: string,
  ipAddress?: string
) {
  const existing = await prisma.subcategory.findUnique({ where: { id: subId } });
  if (!existing) throw AppError.notFound("Subcategory not found");

  const updated = await prisma.subcategory.update({
    where: { id: subId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.slug ? { slug: toSlug(input.slug, input.slug) } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    },
  });

  await recordAuditLog({
    actorId,
    action: "SUBCATEGORY_UPDATED",
    targetType: "Subcategory",
    targetId: subId,
    metadata: { name: updated.name },
    ipAddress,
  });

  return updated;
}

export async function deleteSubcategory(subId: string, actorId: string, ipAddress?: string) {
  const inUseCount = await prisma.business.count({ where: { subcategoryId: subId } });
  if (inUseCount > 0) {
    throw AppError.conflict(
      `Cannot delete subcategory while ${inUseCount} business(es) reference it`,
      "SUBCATEGORY_IN_USE"
    );
  }

  const deleted = await prisma.subcategory.delete({ where: { id: subId } });

  await recordAuditLog({
    actorId,
    action: "SUBCATEGORY_DELETED",
    targetType: "Subcategory",
    targetId: subId,
    metadata: { name: deleted.name },
    ipAddress,
  });

  return { success: true };
}
