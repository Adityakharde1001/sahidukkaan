import { prisma } from "@sahidukkaan/database";

export async function listCategoriesWithSubcategories() {
  return prisma.category.findMany({
    include: { subcategories: { orderBy: { name: "asc" } } },
    orderBy: { name: "asc" },
  });
}
