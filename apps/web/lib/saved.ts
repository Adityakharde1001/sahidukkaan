import type { Business, VerificationStatus } from "@/types/business";

export const SAVED_STORAGE_KEY = "sahidukkaan_saved";
export const RECENT_STORAGE_KEY = "sahidukkaan_recent";
export const SAVED_CHANGE_EVENT = "sahidukkaan:saved-change";

export type RecentBusinessItem = {
  id: string;
  name: string;
  categoryLabel: string;
  area?: string | null;
  city?: string | null;
  avgRating: number;
  reviewCount: number;
  verificationStatus: VerificationStatus;
  photoUrl?: string | null;
  viewedAt: number;
};

export function getSavedBusinessIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export function isBusinessSaved(businessId: string): boolean {
  return getSavedBusinessIds().includes(businessId);
}

export function toggleSavedBusinessId(businessId: string): { saved: boolean; list: string[] } {
  const list = getSavedBusinessIds();
  const exists = list.includes(businessId);
  const updated = exists ? list.filter((id) => id !== businessId) : [businessId, ...list];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(SAVED_CHANGE_EVENT, { detail: updated }));
    } catch {
      // Ignore
    }
  }
  return { saved: !exists, list: updated };
}

export function getRecentBusinesses(): RecentBusinessItem[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentBusiness(business: Business): void {
  if (typeof window === "undefined" || !business?.id) return;
  try {
    const categoryLabel = business.subcategory?.category?.name
      ? `${business.subcategory.category.name} · ${business.subcategory.name}`
      : business.subcategory?.name || "Local Business";

    const photoUrl =
      business.photos?.find((p) => p.isPrimary)?.url || business.photos?.[0]?.url || null;

    const entry: RecentBusinessItem = {
      id: business.id,
      name: business.name,
      categoryLabel,
      area: business.area,
      city: business.city,
      avgRating: business.avgRating,
      reviewCount: business.reviewCount,
      verificationStatus: business.verificationStatus,
      photoUrl,
      viewedAt: Date.now(),
    };

    const existing = getRecentBusinesses().filter((item) => item.id !== business.id);
    const updated = [entry, ...existing].slice(0, 6);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
}

