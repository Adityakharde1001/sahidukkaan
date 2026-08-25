import { Prisma, prisma, Role } from "@sahidukkaan/database";

import { AppError } from "../../utils/AppError";

import {
  BusinessQuery,
  CreateBusinessInput,
  UpdateBusinessInput,
} from "./businesses.schema";

/**
 * Creates a URL-friendly unique slug for a business.
 */
function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return `${base}-${Date.now()}`;
}

/**
 * Search businesses with optional filters and pagination.
 */
export async function searchBusinesses(query: BusinessQuery) {
  const {
    search,
    subcategoryId,
    city,
    page,
    pageSize,
  } = query;

  const where: Prisma.BusinessWhereInput = {
    isActive: true,

    ...(subcategoryId ? { subcategoryId } : {}),

    ...(city
      ? {
          city: {
            equals: city,
            mode: "insensitive",
          },
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              area: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.business.findMany({
      where,

      include: {
        subcategory: {
          include: {
            category: true,
          },
        },

        owner: {
          select: {
            id: true,
            fullName: true,
          },
        },

        photos: true,
        hours: true,
        services: true,
      },

      orderBy: {
        createdAt: "desc",
      },

      skip: (page - 1) * pageSize,
      take: pageSize,
    }),

    prisma.business.count({
      where,
    }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Get one active business by ID.
 */
export async function getBusinessById(id: string) {
  const business = await prisma.business.findUnique({
    where: {
      id,
    },

    include: {
      subcategory: {
        include: {
          category: true,
        },
      },

      owner: {
        select: {
          id: true,
          fullName: true,
        },
      },

      photos: true,
      hours: true,
      services: true,

      reviews: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!business || !business.isActive) {
    throw AppError.notFound("Business not found");
  }

  return business;
}

/**
 * Create a new business.
 */
export async function createBusiness(
  ownerId: string,
  input: CreateBusinessInput
) {
  const subcategory = await prisma.subcategory.findUnique({
    where: {
      id: input.subcategoryId,
    },
  });

  if (!subcategory) {
    throw AppError.badRequest(
      "Invalid subcategoryId",
      "INVALID_SUBCATEGORY"
    );
  }

  const slug = slugify(input.name);

  return prisma.business.create({
    data: {
      ...input,
      ownerId,
      slug,
    },
  });
}

/**
 * Check whether the user owns the business
 * or is an administrator.
 */
async function assertOwnershipOrAdmin(
  businessId: string,
  userId: string,
  role: Role
) {
  const business = await prisma.business.findUnique({
    where: {
      id: businessId,
    },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  if (
    business.ownerId !== userId &&
    role !== Role.ADMIN
  ) {
    throw AppError.forbidden(
      "You do not own this business"
    );
  }

  return business;
}

/**
 * Update an existing business.
 */
export async function updateBusiness(
  businessId: string,
  userId: string,
  role: Role,
  input: UpdateBusinessInput
) {
  await assertOwnershipOrAdmin(
    businessId,
    userId,
    role
  );

  return prisma.business.update({
    where: {
      id: businessId,
    },

    data: input,
  });
}

/**
 * Deactivate a business.
 */
export async function deactivateBusiness(
  businessId: string,
  userId: string,
  role: Role
) {
  await assertOwnershipOrAdmin(
    businessId,
    userId,
    role
  );

  return prisma.business.update({
    where: {
      id: businessId,
    },

    data: {
      isActive: false,
    },
  });
}

/**
 * Set business verification status.
 */
export async function setVerificationStatus(
  businessId: string,
  status: "VERIFIED" | "REJECTED"
) {
  const business = await prisma.business.findUnique({
    where: {
      id: businessId,
    },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  return prisma.business.update({
    where: {
      id: businessId,
    },

    data: {
      verificationStatus: status,
      verifiedAt:
        status === "VERIFIED"
          ? new Date()
          : null,
    },
  });
}