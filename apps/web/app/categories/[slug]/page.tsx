"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ApiError,
  getCategories,
  searchBusinesses,
  type Category,
  type SearchBusinessesOptions,
} from "@/lib/api";
import {
  findCategoryBySlug,
  type MarketplaceCategoryDef,
} from "@/lib/categories-catalog";
import { getCategoryLocaleMeta, useLocale } from "@/lib/i18n";
import { getStoredLocation, subscribeLocationChange, type LocationState } from "@/lib/location";
import type { Business } from "@/types/business";
import BusinessCard from "@/components/ui/BusinessCard";
import LocationModal from "@/components/ui/LocationModal";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";

type SortMode = NonNullable<SearchBusinessesOptions["sort"]>;

function CategoryLandingContent() {
  const { locale, t } = useLocale();
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = String(params?.slug || "");

  const catalogDef: MarketplaceCategoryDef | undefined = findCategoryBySlug(slug);

  const [locationState, setLocationState] = useState<LocationState>({
    label: "",
    city: "",
    mode: "unset",
    updatedAt: 0,
  });
  const [cityOverrideAll, setCityOverrideAll] = useState(false);
  const [dbFallbackTitle, setDbFallbackTitle] = useState<string>("");
  const [resolvedCategorySlug, setResolvedCategorySlug] = useState<string | undefined>(catalogDef?.categorySlug);
  const [resolvedSubcategorySlug, setResolvedSubcategorySlug] = useState<string | undefined>(catalogDef?.subcategorySlug);

  const [sort, setSort] = useState<SortMode>("relevance");
  const [minRating, setMinRating] = useState<string>("");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  // Sync location state from shared app storage (never fabricating defaults)
  useEffect(() => {
    const stored = getStoredLocation();
    const urlCity = searchParams.get("city")?.trim() || "";
    const initial: LocationState = urlCity && urlCity !== stored.city
      ? { ...stored, city: urlCity, label: stored.label || urlCity }
      : stored;
    setLocationState(initial);
    if (typeof initial.latitude === "number" && typeof initial.longitude === "number") {
      setSort("nearest");
    }

    const unsub = subscribeLocationChange((next) => {
      setCityOverrideAll(false);
      setLocationState(next);
      if (typeof next.latitude === "number" && typeof next.longitude === "number") {
        setSort((prev) => (prev === "relevance" ? "nearest" : prev));
      }
      if (next.city) {
        const nextUrl = `/categories/${encodeURIComponent(slug)}?city=${encodeURIComponent(next.city)}`;
        router.replace(nextUrl);
      }
    });
    return unsub;
  }, [slug, searchParams, router]);

  // Resolve DB category slug fallback if slug isn't in static catalog
  useEffect(() => {
    if (catalogDef) {
      setResolvedCategorySlug(catalogDef.categorySlug);
      setResolvedSubcategorySlug(catalogDef.subcategorySlug);
      return;
    }

    let cancelled = false;
    void getCategories()
      .then((cats: Category[]) => {
        if (cancelled) return;
        const matchedCat = cats.find((c) => c.slug === slug);
        if (matchedCat) {
          setDbFallbackTitle(matchedCat.name);
          setResolvedCategorySlug(matchedCat.slug);
          setResolvedSubcategorySlug(undefined);
          return;
        }
        for (const c of cats) {
          const matchedSub = c.subcategories.find((s) => s.slug === slug);
          if (matchedSub) {
            setDbFallbackTitle(matchedSub.name);
            setResolvedCategorySlug(c.slug);
            setResolvedSubcategorySlug(matchedSub.slug);
            return;
          }
        }
      })
      .catch(() => {
        // handled cleanly below
      });

    return () => {
      cancelled = true;
    };
  }, [slug, catalogDef]);

  const effectiveCity = cityOverrideAll ? undefined : locationState.city?.trim() || undefined;

  async function fetchCategoryResults() {
    setLoading(true);
    setApiError(null);
    try {
      const hasCoords = typeof locationState.latitude === "number" && typeof locationState.longitude === "number";
      const res = await searchBusinesses({
        categorySlug: resolvedCategorySlug,
        subcategorySlug: resolvedSubcategorySlug,
        city: effectiveCity,
        minRating: minRating ? Number(minRating) : undefined,
        sort: sort === "nearest" && !hasCoords ? "relevance" : sort,
        lat: !cityOverrideAll && hasCoords ? locationState.latitude : undefined,
        lng: !cityOverrideAll && hasCoords ? locationState.longitude : undefined,
        radiusKm: !cityOverrideAll && hasCoords ? 25 : undefined,
        pageSize: 24,
      });
      setBusinesses(res.items);
      setTotal(res.total);
    } catch (err: unknown) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load category businesses",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchCategoryResults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedCategorySlug, resolvedSubcategorySlug, effectiveCity, sort, minRating, locationState.latitude, locationState.longitude, cityOverrideAll]);

  const locCategoryMeta = catalogDef
    ? getCategoryLocaleMeta(catalogDef.slug, locale, catalogDef.title, catalogDef.description)
    : null;
  const displayTitle = locCategoryMeta?.title || dbFallbackTitle || slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const displayDesc =
    locCategoryMeta?.description ||
    "Discover verified local businesses, trusted reviews, services, and branch locations.";

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ display: "grid", gap: 18 }}>
        <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--sd-muted)" }}>
          <Link href="/categories" style={{ fontWeight: 600 }}>← {t.nav.categories}</Link>
          <span>/</span>
          <strong style={{ color: "var(--sd-ink)" }}>{displayTitle}</strong>
        </nav>

        <header className="sd-page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1>
              {displayTitle}{" "}
              <span style={{ color: "var(--sd-olive)" }}>
                {effectiveCity ? `${t.inPrefix} ${effectiveCity}` : ""}
              </span>
            </h1>
            <p>{displayDesc}</p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {effectiveCity && (
              <button
                type="button"
                className="sd-btn sd-btn-secondary sd-btn-sm"
                onClick={() => setCityOverrideAll(true)}
              >
                {t.allCities}
              </button>
            )}
            {cityOverrideAll && locationState.city && (
              <button
                type="button"
                className="sd-btn sd-btn-secondary sd-btn-sm"
                onClick={() => setCityOverrideAll(false)}
              >
                {locationState.city}
              </button>
            )}
          </div>
        </header>

        {/* Compact Filter & Sort Row */}
        <section
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <span style={{ fontSize: 13, color: "var(--sd-muted)", fontWeight: 600 }}>
            {loading ? t.common.loading : `${total} ${t.common.verified}`}
            {effectiveCity ? ` · ${effectiveCity}` : ""}
          </span>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <select
              className="sd-select"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              aria-label="Filter by minimum rating"
              style={{ minHeight: 36, width: "auto" }}
            >
              <option value="">Any ★</option>
              <option value="3.5">3.5★ +</option>
              <option value="4">4.0★ +</option>
              <option value="4.5">4.5★ +</option>
            </select>

            <select
              className="sd-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              aria-label="Sort businesses"
              style={{ minHeight: 36, width: "auto" }}
            >
              <option value="relevance">Relevance</option>
              <option value="nearest">Nearest</option>
              <option value="rating">Highest Rated</option>
              <option value="reviews">Most Reviewed</option>
            </select>
          </div>
        </section>

        {/* Results */}
        {loading ? (
          <LoadingState title={t.common.loading} />
        ) : apiError ? (
          <ApiErrorState
            isOffline={apiError.isOffline}
            description={apiError.message}
            onRetry={() => void fetchCategoryResults()}
          />
        ) : businesses.length === 0 ? (
          <EmptyState
            title={t.home.noBusinessesTitle}
            description={t.home.noBusinessesDesc}
            actions={
              <>
                <button
                  type="button"
                  className="sd-btn sd-btn-lime sd-btn-sm"
                  onClick={() => setIsLocationModalOpen(true)}
                >
                  {t.home.changeCityBtn}
                </button>
                {effectiveCity && (
                  <button
                    type="button"
                    className="sd-btn sd-btn-secondary sd-btn-sm"
                    onClick={() => setCityOverrideAll(true)}
                  >
                    {t.home.exploreAllBtn}
                  </button>
                )}
              </>
            }
          />
        ) : (
          <div className="sd-grid-3">
            {businesses.map((biz) => (
              <BusinessCard key={biz.id} business={biz} userLocation={locationState} />
            ))}
          </div>
        )}
      </div>

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocationChange={(next) => {
          setCityOverrideAll(false);
          setLocationState(next);
        }}
      />
    </main>
  );
}

export default function CategorySlugPage() {
  return (
    <Suspense
      fallback={
        <main className="sd-page">
          <div className="sd-container">
            <LoadingState title="Loading category directory..." />
          </div>
        </main>
      }
    >
      <CategoryLandingContent />
    </Suspense>
  );
}
