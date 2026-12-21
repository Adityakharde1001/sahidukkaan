import {
  BusinessType,
  Prisma,
  Role,
  VerificationStatus,
  prisma,
} from "@sahidukkaan/database";
import { hasAnyRole } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import { notifyUser } from "../notifications/notifications.service";
import {
  BusinessQuery,
  CreateBusinessInput,
  UpdateBusinessInput,
  VerifyBusinessInput,
} from "./businesses.schema";

export type BusinessPermission = "catalogue" | "orders" | "promotions";

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return `${base || "business"}-${Date.now()}`;
}

function cleanOptionalText(val?: string | null): string | undefined {
  if (val === undefined || val === null) return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const BUSINESS_PUBLIC_INCLUDE = {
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
  photos: {
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
  },
  hours: true,
  services: {
    orderBy: { createdAt: "asc" as const },
  },
  branches: {
    where: { isActive: true },
    orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }],
  },
};

const SEARCH_STOP_WORDS = new Set([
  "best",
  "near",
  "me",
  "in",
  "at",
  "around",
  "top",
  "good",
  "find",
  "the",
  "for",
  "of",
  "with",
]);

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function computeBusinessDistanceKm(
  userLat: number,
  userLng: number,
  business: {
    latitude: number | null;
    longitude: number | null;
    branches?: Array<{ latitude: number | null; longitude: number | null }>;
  }
): number | null {
  let minKm: number | null = null;
  if (business.latitude != null && business.longitude != null) {
    minKm = haversineKm(userLat, userLng, business.latitude, business.longitude);
  }
  if (Array.isArray(business.branches)) {
    for (const br of business.branches) {
      if (br.latitude != null && br.longitude != null) {
        const d = haversineKm(userLat, userLng, br.latitude, br.longitude);
        if (minKm === null || d < minKm) minKm = d;
      }
    }
  }
  return minKm !== null ? Math.round(minKm * 100) / 100 : null;
}

function extractSearchTokens(raw?: string): string[] {
  if (!raw) return [];
  const words = raw
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z0-9-]/gi, ""))
    .filter((w) => w.length >= 2);

  const meaningful = words.filter((w) => !SEARCH_STOP_WORDS.has(w));
  return meaningful.length > 0 ? meaningful : words;
}

function buildTokenOr(term: string): Prisma.BusinessWhereInput {
  return {
    OR: [
      { name: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { area: { contains: term, mode: "insensitive" } },
      { city: { contains: term, mode: "insensitive" } },
      { subcategory: { name: { contains: term, mode: "insensitive" } } },
      { subcategory: { category: { name: { contains: term, mode: "insensitive" } } } },
      { services: { some: { name: { contains: term, mode: "insensitive" } } } },
      { cuisineTypes: { has: term } },
    ],
  };
}

function computeRelevanceScore(
  business: {
    name: string;
    description: string | null;
    area: string;
    city: string;
    avgRating: number;
    reviewCount: number;
    subcategory?: { name: string; category?: { name: string } | null } | null;
    services?: Array<{ name: string }>;
  },
  rawQuery: string,
  tokens: string[]
): number {
  let score = 0;
  const full = rawQuery.trim().toLowerCase();
  const nameLower = business.name.toLowerCase();

  if (full) {
    if (nameLower === full) score += 100;
    else if (nameLower.startsWith(full)) score += 65;
    else if (nameLower.includes(full)) score += 45;
  }

  for (const tok of tokens) {
    if (nameLower.includes(tok)) score += 25;
    if (business.subcategory?.name.toLowerCase().includes(tok)) score += 20;
    if (business.subcategory?.category?.name.toLowerCase().includes(tok)) score += 16;
    if (business.services?.some((s) => s.name.toLowerCase().includes(tok))) score += 18;
    if (business.area.toLowerCase().includes(tok) || business.city.toLowerCase().includes(tok)) {
      score += 12;
    }
    if (business.description?.toLowerCase().includes(tok)) score += 6;
  }

  score += (business.avgRating || 0) * 3 + Math.min(business.reviewCount || 0, 20) * 0.4;
  return score;
}

/**
 * Search ONLY verified, active businesses with genuine server-side geo filtering & sorting.
 * Unverified (PENDING) and REJECTED listings never leak publicly.
 */
export async function searchBusinesses(query: BusinessQuery) {
  const {
    search,
    subcategoryId,
    subcategorySlug,
    categorySlug,
    businessType,
    city,
    minRating,
    lat,
    lng,
    radiusKm,
    sort = "relevance",
    page,
    pageSize,
  } = query;

  const trimmedSearch = search?.trim() || "";
  const tokens = extractSearchTokens(trimmedSearch);

  const cityFilter: Prisma.BusinessWhereInput | undefined = city
    ? {
        OR: [
          { city: { equals: city, mode: "insensitive" } },
          {
            branches: {
              some: {
                isActive: true,
                city: { equals: city, mode: "insensitive" },
              },
            },
          },
        ],
      }
    : undefined;

  const baseWhere: Prisma.BusinessWhereInput = {
    isActive: true,
    verificationStatus: VerificationStatus.VERIFIED,
    ...(subcategoryId ? { subcategoryId } : {}),
    ...(subcategorySlug ? { subcategory: { slug: subcategorySlug } } : {}),
    ...(categorySlug ? { subcategory: { category: { slug: categorySlug } } } : {}),
    ...(businessType ? { businessType: businessType as BusinessType } : {}),
    ...(cityFilter ? { AND: [cityFilter] } : {}),
    ...(minRating !== undefined ? { avgRating: { gte: minRating } } : {}),
  };

  let searchWhere: Prisma.BusinessWhereInput = baseWhere;
  if (tokens.length === 1) {
    searchWhere = {
      ...baseWhere,
      AND: [...(cityFilter ? [cityFilter] : []), buildTokenOr(tokens[0])],
    };
  } else if (tokens.length > 1) {
    searchWhere = {
      ...baseWhere,
      AND: [...(cityFilter ? [cityFilter] : []), ...tokens.map((tok) => buildTokenOr(tok))],
    };
  }

  const hasCoords = typeof lat === "number" && typeof lng === "number";

  if (!hasCoords && sort === "newest") {
    const [items, total] = await prisma.$transaction([
      prisma.business.findMany({
        where: searchWhere,
        include: BUSINESS_PUBLIC_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.business.count({ where: searchWhere }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  let candidates = await prisma.business.findMany({
    where: searchWhere,
    include: BUSINESS_PUBLIC_INCLUDE,
    orderBy: { createdAt: "desc" },
  });

  // Natural-language fallback when strict multi-token AND returned 0 matches
  if (candidates.length === 0 && tokens.length > 1) {
    candidates = await prisma.business.findMany({
      where: {
        ...baseWhere,
        OR: tokens.map((tok) => buildTokenOr(tok)),
      },
      include: BUSINESS_PUBLIC_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
  }

  const enriched = candidates.map((b) => ({
    ...b,
    distanceKm: hasCoords ? computeBusinessDistanceKm(lat!, lng!, b) : null,
  }));

  const radiusFiltered =
    hasCoords && radiusKm !== undefined
      ? enriched.filter((b) => b.distanceKm !== null && b.distanceKm <= radiusKm)
      : enriched;

  radiusFiltered.sort((a, b) => {
    if (sort === "nearest" && hasCoords) {
      if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm !== null && b.distanceKm === null) return -1;
      if (a.distanceKm === null && b.distanceKm !== null) return 1;
      return (b.avgRating || 0) - (a.avgRating || 0);
    }

    if (sort === "rating") {
      if ((b.avgRating || 0) !== (a.avgRating || 0)) {
        return (b.avgRating || 0) - (a.avgRating || 0);
      }
      return (b.reviewCount || 0) - (a.reviewCount || 0);
    }

    if (sort === "reviews") {
      if ((b.reviewCount || 0) !== (a.reviewCount || 0)) {
        return (b.reviewCount || 0) - (a.reviewCount || 0);
      }
      return (b.avgRating || 0) - (a.avgRating || 0);
    }

    // Default "relevance": weighted match score + nearest distance tiebreaker when coords provided
    const scoreA = computeRelevanceScore(a, trimmedSearch, tokens);
    const scoreB = computeRelevanceScore(b, trimmedSearch, tokens);
    if (scoreB !== scoreA) return scoreB - scoreA;
    if (hasCoords && a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const total = radiusFiltered.length;
  const start = (page - 1) * pageSize;
  const pagedItems = radiusFiltered.slice(start, start + pageSize);

  return {
    items: pagedItems,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Grouped live search autocomplete across verified Businesses, Categories/Subcategories, and Services.
 */
export async function getSearchSuggestions(rawQuery: string, city?: string) {
  const q = rawQuery.trim();
  if (!q) {
    return { businesses: [], categories: [], services: [] };
  }

  const tokens = extractSearchTokens(q);
  const firstTerm = tokens[0] || q;

  const cityWhere: Prisma.BusinessWhereInput | undefined = city
    ? {
        OR: [
          { city: { equals: city, mode: "insensitive" } },
          { branches: { some: { isActive: true, city: { equals: city, mode: "insensitive" } } } },
        ],
      }
    : undefined;

  const [businesses, subcategories, services] = await Promise.all([
    prisma.business.findMany({
      where: {
        isActive: true,
        verificationStatus: VerificationStatus.VERIFIED,
        ...(cityWhere ? { AND: [cityWhere] } : {}),
        OR: [
          { name: { contains: firstTerm, mode: "insensitive" } },
          { area: { contains: firstTerm, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        area: true,
        city: true,
        avgRating: true,
        subcategory: { select: { name: true, category: { select: { name: true } } } },
      },
      orderBy: [{ avgRating: "desc" }, { reviewCount: "desc" }],
      take: 5,
    }),
    prisma.subcategory.findMany({
      where: {
        OR: [
          { name: { contains: firstTerm, mode: "insensitive" } },
          { category: { name: { contains: firstTerm, mode: "insensitive" } } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        category: { select: { id: true, name: true, slug: true } },
      },
      take: 5,
    }),
    prisma.businessService.findMany({
      where: {
        name: { contains: firstTerm, mode: "insensitive" },
        isAvailable: true,
        business: {
          isActive: true,
          verificationStatus: VerificationStatus.VERIFIED,
          ...(cityWhere ? { AND: [cityWhere] } : {}),
        },
      },
      select: {
        id: true,
        name: true,
        businessId: true,
        business: { select: { name: true, city: true } },
      },
      take: 5,
    }),
  ]);

  return {
    businesses,
    categories: subcategories,
    services,
  };
}

/**
 * List businesses owned by or staffed by the signed-in user (includes PENDING/REJECTED).
 */
export async function getMyBusinesses(userId: string) {
  return prisma.business.findMany({
    where: {
      OR: [
        { ownerId: userId },
        {
          members: {
            some: {
              userId,
              isActive: true,
            },
          },
        },
      ],
    },
    include: {
      ...BUSINESS_PUBLIC_INCLUDE,
      documents: {
        orderBy: { createdAt: "desc" },
      },
      members: {
        where: { isActive: true },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      reviews: {
        where: { isHidden: false },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Get a business by ID. Public callers may ONLY inspect active VERIFIED listings;
 * Owners, active staff members, and Admins can also preview PENDING/REJECTED listings and documents.
 */
export async function getBusinessById(
  id: string,
  viewer?: { userId: string; role: Role; roles: Role[] }
) {
  const business = await prisma.business.findUnique({
    where: { id },
    include: {
      ...BUSINESS_PUBLIC_INCLUDE,
      reviews: {
        where: { isHidden: false },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  let canViewPrivileged = false;
  if (viewer) {
    if (hasAnyRole(viewer, Role.ADMIN) || business.ownerId === viewer.userId) {
      canViewPrivileged = true;
    } else {
      const member = await prisma.businessMember.findUnique({
        where: { businessId_userId: { businessId: id, userId: viewer.userId } },
      });
      if (member?.isActive) {
        canViewPrivileged = true;
      }
    }
  }

  if (!canViewPrivileged && (!business.isActive || business.verificationStatus !== VerificationStatus.VERIFIED)) {
    throw AppError.notFound("Business not found");
  }

  if (!canViewPrivileged) {
    return business;
  }

  const documents = await prisma.verificationDocument.findMany({
    where: { businessId: id },
    orderBy: { createdAt: "desc" },
  });

  return {
    ...business,
    documents,
  };
}

/**
 * Create a new canonical business record along with its initial primary branch & owner membership.
 */
export async function createBusiness(
  ownerId: string,
  input: CreateBusinessInput,
  ipAddress?: string
) {
  const subcategory = await prisma.subcategory.findUnique({
    where: { id: input.subcategoryId },
  });
  if (!subcategory) {
    throw AppError.notFound("Selected subcategory not found", "SUBCATEGORY_NOT_FOUND");
  }

  const slug = slugify(input.name);
  const phone = cleanOptionalText(input.phone);
  const email = cleanOptionalText(input.email);
  const website = cleanOptionalText(input.website);
  const gstNumber = cleanOptionalText(input.gstNumber);
  const fssaiNumber = cleanOptionalText(input.fssaiNumber);

  const supportsWholesale = Boolean(
    input.supportsWholesale || input.businessType === "WHOLESALER"
  );
  const supportsOrdering = Boolean(input.supportsOrdering);

  const business = await prisma.$transaction(async (tx) => {
    const created = await tx.business.create({
      data: {
        name: input.name,
        description: cleanOptionalText(input.description),
        subcategoryId: input.subcategoryId,
        ownerId,
        slug,
        businessType: (input.businessType ?? "RETAIL") as BusinessType,
        verificationStatus: VerificationStatus.SUBMITTED,
        supportsOrdering,
        supportsBookings: Boolean(input.supportsBookings),
        supportsWholesale,
        supportsDelivery: Boolean(input.supportsDelivery),
        gstNumber,
        fssaiNumber,
        cuisineTypes: input.cuisineTypes ?? [],
        priceBand: input.priceBand,
        address: input.address,
        area: input.area,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        latitude: input.latitude,
        longitude: input.longitude,
        phone,
        email,
        website,
        branches: {
          create: {
            name: "Main Branch",
            isPrimary: true,
            address: input.address,
            area: input.area,
            city: input.city,
            state: input.state,
            pincode: input.pincode,
            latitude: input.latitude,
            longitude: input.longitude,
            phone,
          },
        },
        members: {
          create: {
            userId: ownerId,
            memberRole: "OWNER",
            canManageCatalogue: true,
            canManageOrders: true,
            canManagePromotions: true,
          },
        },
      },
      include: BUSINESS_PUBLIC_INCLUDE,
    });

    const currentOwner = await tx.user.findUnique({
      where: { id: ownerId },
      select: { role: true, roles: true },
    });

    if (currentOwner) {
      const rolesToGrant: Role[] = [Role.OWNER];
      if (supportsWholesale) rolesToGrant.push(Role.SUPPLIER);

      const mergedRoles = Array.from(
        new Set<Role>([...(currentOwner.roles ?? []), currentOwner.role, ...rolesToGrant])
      );

      await tx.user.update({
        where: { id: ownerId },
        data: {
          role: currentOwner.role === Role.USER ? Role.OWNER : currentOwner.role,
          roles: mergedRoles,
        },
      });
    }

    return created;
  });

  await recordAuditLog({
    actorId: ownerId,
    action: "BUSINESS_CREATED",
    targetType: "Business",
    targetId: business.id,
    metadata: {
      name: business.name,
      businessType: business.businessType,
      city: business.city,
    },
    ipAddress,
  });

  return business;
}

/**
 * Shared RBAC guard for Owner, Admin, or active BusinessMember with required permission.
 */
export async function assertOwnershipOrAdmin(
  businessId: string,
  userId: string,
  roleOrRoles: Role | Role[],
  permission?: BusinessPermission
) {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  const isAdmin = Array.isArray(roleOrRoles)
    ? roleOrRoles.includes(Role.ADMIN)
    : roleOrRoles === Role.ADMIN;

  if (business.ownerId === userId || isAdmin) {
    return business;
  }

  const member = await prisma.businessMember.findUnique({
    where: { businessId_userId: { businessId, userId } },
  });

  if (!member || !member.isActive) {
    throw AppError.forbidden("You do not own this business");
  }

  if (member.memberRole === "OWNER" || member.memberRole === "MANAGER") {
    return business;
  }

  if (
    (permission === "catalogue" && member.canManageCatalogue) ||
    (permission === "orders" && member.canManageOrders) ||
    (permission === "promotions" && member.canManagePromotions)
  ) {
    return business;
  }

  throw AppError.forbidden("Insufficient business staff permissions for this action");
}

export async function updateBusiness(
  businessId: string,
  userId: string,
  roleOrRoles: Role | Role[],
  input: UpdateBusinessInput,
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roleOrRoles);

  const data: Prisma.BusinessUpdateInput = {
    ...(input.name ? { name: input.name } : {}),
    ...(input.description !== undefined ? { description: cleanOptionalText(input.description) ?? null } : {}),
    ...(input.subcategoryId ? { subcategory: { connect: { id: input.subcategoryId } } } : {}),
    ...(input.businessType ? { businessType: input.businessType as BusinessType } : {}),
    ...(input.supportsOrdering !== undefined ? { supportsOrdering: input.supportsOrdering } : {}),
    ...(input.supportsBookings !== undefined ? { supportsBookings: input.supportsBookings } : {}),
    ...(input.supportsWholesale !== undefined ? { supportsWholesale: input.supportsWholesale } : {}),
    ...(input.supportsDelivery !== undefined ? { supportsDelivery: input.supportsDelivery } : {}),
    ...(input.gstNumber !== undefined ? { gstNumber: cleanOptionalText(input.gstNumber) ?? null } : {}),
    ...(input.fssaiNumber !== undefined ? { fssaiNumber: cleanOptionalText(input.fssaiNumber) ?? null } : {}),
    ...(input.cuisineTypes !== undefined ? { cuisineTypes: input.cuisineTypes } : {}),
    ...(input.priceBand !== undefined ? { priceBand: input.priceBand } : {}),
    ...(input.address ? { address: input.address } : {}),
    ...(input.area ? { area: input.area } : {}),
    ...(input.city ? { city: input.city } : {}),
    ...(input.state ? { state: input.state } : {}),
    ...(input.pincode ? { pincode: input.pincode } : {}),
    ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
    ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
    ...(input.phone !== undefined ? { phone: cleanOptionalText(input.phone) ?? null } : {}),
    ...(input.email !== undefined ? { email: cleanOptionalText(input.email) ?? null } : {}),
    ...(input.website !== undefined ? { website: cleanOptionalText(input.website) ?? null } : {}),
  };

  const updated = await prisma.business.update({
    where: { id: businessId },
    data,
    include: BUSINESS_PUBLIC_INCLUDE,
  });

  await recordAuditLog({
    actorId: userId,
    action: "BUSINESS_UPDATED",
    targetType: "Business",
    targetId: businessId,
    metadata: { fields: Object.keys(input) },
    ipAddress,
  });

  return updated;
}

export async function deactivateBusiness(
  businessId: string,
  userId: string,
  roleOrRoles: Role | Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roleOrRoles);

  const deactivated = await prisma.business.update({
    where: { id: businessId },
    data: { isActive: false },
  });

  await recordAuditLog({
    actorId: userId,
    action: "BUSINESS_DEACTIVATED",
    targetType: "Business",
    targetId: businessId,
    metadata: { name: deactivated.name },
    ipAddress,
  });

  return deactivated;
}

export async function submitForReview(
  businessId: string,
  userId: string,
  roles: Role[],
  ipAddress?: string
) {
  await assertOwnershipOrAdmin(businessId, userId, roles);
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw AppError.notFound("Business not found");

  if (business.verificationStatus === VerificationStatus.VERIFIED) {
    return prisma.business.findUniqueOrThrow({
      where: { id: businessId },
      include: BUSINESS_PUBLIC_INCLUDE,
    });
  }
  if (business.verificationStatus === VerificationStatus.SUSPENDED) {
    throw AppError.forbidden(
      "Suspended listings require administrator reactivation. Submit a support appeal to resolve.",
      "BUSINESS_SUSPENDED"
    );
  }

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: {
      verificationStatus: VerificationStatus.PENDING,
      rejectionReason: null,
    },
    include: BUSINESS_PUBLIC_INCLUDE,
  });

  await recordAuditLog({
    actorId: userId,
    action: "BUSINESS_SUBMITTED_FOR_REVIEW",
    targetType: "Business",
    targetId: businessId,
    metadata: { businessName: business.name },
    ipAddress,
  });

  return updated;
}

export async function setVerificationStatus(
  businessId: string,
  input: VerifyBusinessInput,
  adminUserId: string,
  ipAddress?: string
) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) {
    throw AppError.notFound("Business not found");
  }

  const isVerified = input.status === "VERIFIED";
  const isSuspended = input.status === "SUSPENDED";
  const isRejected = input.status === "REJECTED";
  const cleanReason = cleanOptionalText(input.reason);

  const rejectionReason = isRejected
    ? cleanReason ?? "Did not meet verification requirements"
    : null;
  const suspensionReason = isSuspended
    ? cleanReason ?? "Suspended pending moderation review"
    : null;

  const updated = await prisma.business.update({
    where: { id: businessId },
    data: {
      verificationStatus: input.status as VerificationStatus,
      verifiedAt: isVerified ? new Date() : null,
      verifiedById: adminUserId,
      rejectionReason,
      suspensionReason,
      suspendedAt: isSuspended ? new Date() : null,
    },
    include: BUSINESS_PUBLIC_INCLUDE,
  });

  const actionName = isVerified
    ? "BUSINESS_VERIFIED"
    : isSuspended
    ? "BUSINESS_SUSPENDED"
    : isRejected
    ? "BUSINESS_REJECTED"
    : "BUSINESS_MARKED_PENDING";

  await recordAuditLog({
    actorId: adminUserId,
    action: actionName,
    targetType: "Business",
    targetId: businessId,
    metadata: {
      businessName: business.name,
      status: input.status,
      reason: rejectionReason ?? suspensionReason,
    },
    ipAddress,
  });

  const notifyMessage = isVerified
    ? "Congratulations! Your business is now live across SahiDukkaan public search and discovery."
    : isSuspended
    ? `Your listing has been temporarily suspended: ${suspensionReason}`
    : isRejected
    ? `Verification returned REJECTED: ${rejectionReason}`
    : "Your listing is under active verification review.";

  await notifyUser({
    userId: business.ownerId,
    title: isVerified
      ? `Listing Verified: ${business.name}`
      : isSuspended
      ? `Listing Suspended: ${business.name}`
      : `Verification Update: ${business.name}`,
    message: notifyMessage,
    category: "VERIFICATION",
    linkHref: "/merchant",
  });

  return updated;
}

export async function getAdminBusinesses(status?: VerificationStatus) {
  return prisma.business.findMany({
    where: {
      ...(status ? { verificationStatus: status } : {}),
    },
    include: {
      owner: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
        },
      },
      subcategory: {
        include: {
          category: true,
        },
      },
      photos: true,
      hours: true,
      services: true,
      branches: true,
      documents: {
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAdminAuditLogs(limit = 60) {
  return prisma.auditLog.findMany({
    include: {
      actor: {
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
  });
}