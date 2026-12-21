"use client";

import { Suspense, FormEvent, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, getCategories, searchBusinesses, type Category } from "@/lib/api";
import {
  getStoredLocation,
  parseSearchLocationIntent,
  subscribeLocationChange,
  type LocationState,
} from "@/lib/location";
import type { Business } from "@/types/business";
import BusinessCard from "@/components/ui/BusinessCard";
import LocationModal from "@/components/ui/LocationModal";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { Pagination } from "@/components/ui/WorkspaceControls";

type SortMode = "relevance" | "nearest" | "rating" | "reviews";

function SearchResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlQ = searchParams.get("q") || "";
  const urlCity = searchParams.get("city") || "";
  const urlExplicitCity = searchParams.get("explicitCity") === "1";
  const urlCategorySlug = searchParams.get("categorySlug") || "";
  const urlSubcategorySlug = searchParams.get("subcategorySlug") || "";
  const urlSubcatId = searchParams.get("subcategoryId") || "";
  const urlMinRating = Number(searchParams.get("minRating") || "0") || 0;
  const urlPage = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [queryInput, setQueryInput] = useState(urlQ);
  const [cityFilter, setCityFilter] = useState(urlCity);
  const [explicitCityActive, setExplicitCityActive] = useState(urlExplicitCity);
  const [categorySlugFilter, setCategorySlugFilter] = useState(urlCategorySlug);
  const [subcategorySlugFilter, setSubcategorySlugFilter] = useState(urlSubcategorySlug);
  const [subcategoryId, setSubcategoryId] = useState(urlSubcatId);
  const [minRating, setMinRating] = useState<number>(urlMinRating);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortMode>("relevance");
  const [page, setPage] = useState(urlPage);

  const [locationState, setLocationState] = useState<LocationState>({
    label: "",
    city: "",
    mode: "unset",
    updatedAt: 0,
  });
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const [items, setItems] = useState<Business[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ message: string; isOffline: boolean } | null>(null);

  useEffect(() => {
    const loc = getStoredLocation();
    setLocationState(loc);
    if (!urlCity && loc.city) setCityFilter(loc.city);
    if (!urlExplicitCity && loc.latitude != null && loc.longitude != null) setSortBy("nearest");

    return subscribeLocationChange((next) => {
      setLocationState(next);
      if (!urlExplicitCity) {
        setCityFilter(next.city || "");
      }
      if (next.latitude != null && next.longitude != null) {
        setSortBy((prev) => (prev === "relevance" ? "nearest" : prev));
      }
    });
  }, [urlExplicitCity, urlCity]);

  useEffect(() => {
    getCategories()
      .then((cats) => setCategories(cats))
      .catch(() => setCategories([]));
  }, []);

  // Keep state synchronized with browser Back/Forward navigation
  useEffect(() => {
    setQueryInput(urlQ);
    setExplicitCityActive(urlExplicitCity);
    setCategorySlugFilter(urlCategorySlug);
    setSubcategorySlugFilter(urlSubcategorySlug);
    setSubcategoryId(urlSubcatId);
    setMinRating(urlMinRating);
    setPage(urlPage);

    if (urlCity) {
      setCityFilter(urlCity);
    } else {
      const stored = getStoredLocation();
      setCityFilter(stored.city || "");
    }
  }, [
    urlQ,
    urlCity,
    urlExplicitCity,
    urlCategorySlug,
    urlSubcategorySlug,
    urlSubcatId,
    urlMinRating,
    urlPage,
  ]);

  const hasValidCoordinates =
    !explicitCityActive &&
    typeof locationState.latitude === "number" &&
    typeof locationState.longitude === "number";

  async function executeSearch() {
    setLoading(true);
    setApiError(null);
    try {
      const activeSearch = urlQ || undefined;
      const data = await searchBusinesses({
        search: activeSearch,
        categorySlug: categorySlugFilter || undefined,
        subcategorySlug: subcategorySlugFilter || undefined,
        subcategoryId: subcategoryId || undefined,
        city: cityFilter.trim() || undefined,
        minRating: minRating > 0 ? minRating : undefined,
        ...(hasValidCoordinates
          ? { lat: locationState.latitude, lng: locationState.longitude }
          : {}),
        ...(hasValidCoordinates && maxDistanceKm != null ? { radiusKm: maxDistanceKm } : {}),
        sort: sortBy === "nearest" && !hasValidCoordinates ? "relevance" : sortBy,
        page,
        pageSize: 12,
      });
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages || 1));
    } catch (err) {
      setItems([]);
      setTotal(0);
      setTotalPages(1);
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to fetch search results.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void executeSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    urlQ,
    categorySlugFilter,
    subcategorySlugFilter,
    subcategoryId,
    cityFilter,
    minRating,
    maxDistanceKm,
    sortBy,
    page,
    locationState.latitude,
    locationState.longitude,
  ]);

  function pushSearchUrl(overrides?: {
    q?: string;
    city?: string;
    explicitCity?: boolean;
    subcategoryId?: string;
    categorySlug?: string;
    subcategorySlug?: string;
    minRating?: number;
    page?: number;
  }) {
    const params = new URLSearchParams();
    const nextQ = overrides?.q !== undefined ? overrides.q : queryInput;
    const nextCity = overrides?.city !== undefined ? overrides.city : cityFilter;
    const nextExplicit = overrides?.explicitCity !== undefined ? overrides.explicitCity : explicitCityActive;
    const nextSubId = overrides?.subcategoryId !== undefined ? overrides.subcategoryId : subcategoryId;
    const nextCatSlug = overrides?.categorySlug !== undefined ? overrides.categorySlug : categorySlugFilter;
    const nextSubSlug = overrides?.subcategorySlug !== undefined ? overrides.subcategorySlug : subcategorySlugFilter;
    const nextMinRating = overrides?.minRating !== undefined ? overrides.minRating : minRating;
    const nextPage = overrides?.page !== undefined ? overrides.page : 1;

    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextCity.trim()) params.set("city", nextCity.trim());
    if (nextExplicit) params.set("explicitCity", "1");
    if (nextCatSlug) params.set("categorySlug", nextCatSlug);
    if (nextSubSlug) params.set("subcategorySlug", nextSubSlug);
    if (nextSubId) params.set("subcategoryId", nextSubId);
    if (nextMinRating > 0) params.set("minRating", String(nextMinRating));
    if (nextPage > 1) params.set("page", String(nextPage));

    const qs = params.toString();
    router.push(qs ? `/search?${qs}` : "/search");
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const { cleanedQuery, explicitCity } = parseSearchLocationIntent(queryInput);
    const nextCity = explicitCity || cityFilter.trim();
    const isExplicit = Boolean(explicitCity) || (explicitCityActive && nextCity === urlCity);
    setPage(1);
    pushSearchUrl({
      q: cleanedQuery,
      city: nextCity,
      explicitCity: isExplicit,
      page: 1,
    });
  }

  const allSubcategories = categories.flatMap((c) =>
    c.subcategories.map((s) => ({ ...s, categoryName: c.name }))
  );

  const activeFilterCount =
    (subcategoryId || categorySlugFilter || subcategorySlugFilter ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (maxDistanceKm ? 1 : 0);

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header" style={{ marginBottom: 16 }}>
          <div>
            <h1>{cityFilter ? `Search in ${cityFilter}` : "Search"}</h1>
            <p>Find verified shops, food places, services, and local businesses.</p>
          </div>
        </header>

        {explicitCityActive && cityFilter && locationState.city && cityFilter.toLowerCase() !== locationState.city.toLowerCase() && (
          <div
            className="sd-card"
            style={{
              padding: "10px 14px",
              marginBottom: 14,
              background: "var(--sd-soft-lime)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              fontSize: 13,
            }}
          >
            <span>
              Results in <strong>{cityFilter}</strong> (saved town remains <strong>{locationState.city}</strong>).
            </span>
            <button
              type="button"
              className="sd-btn sd-btn-secondary sd-btn-sm"
              onClick={() => {
                setExplicitCityActive(false);
                setCityFilter(locationState.city);
                pushSearchUrl({ city: locationState.city, explicitCity: false, page: 1 });
              }}
            >
              Switch to {locationState.city}
            </button>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="search-box" style={{ maxWidth: "100%", marginBottom: 14 }}>
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Search businesses, dishes, categories, or services…"
            aria-label="Search query"
          />
          {queryInput && (
            <button
              type="button"
              className="clear-button"
              onClick={() => {
                setQueryInput("");
                pushSearchUrl({ q: "", categorySlug: "", subcategorySlug: "", subcategoryId: "", explicitCity: false, page: 1 });
              }}
            >
              Clear
            </button>
          )}
          <button type="submit" className="search-button">Search</button>
        </form>

        {/* Compact Sort & Filter Bar with Expandable Filters */}
        <section style={{ marginBottom: 20 }} aria-label="Search controls">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className={`sd-btn sd-btn-sm ${showFilters || activeFilterCount > 0 ? "sd-btn-forest" : "sd-btn-secondary"}`}
                aria-expanded={showFilters}
                onClick={() => setShowFilters((v) => !v)}
              >
                {showFilters ? "Hide Filters" : `Filters${activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}`}
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="sd-btn sd-btn-secondary sd-btn-sm"
                  onClick={() => {
                    setCategorySlugFilter("");
                    setSubcategorySlugFilter("");
                    setSubcategoryId("");
                    setMinRating(0);
                    setMaxDistanceKm(null);
                    setPage(1);
                    pushSearchUrl({ categorySlug: "", subcategorySlug: "", subcategoryId: "", minRating: 0, page: 1 });
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <select
                id="search-sort-select"
                className="sd-select"
                style={{ minHeight: 36, width: "auto" }}
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortMode);
                  setPage(1);
                }}
                aria-label="Sort results"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="nearest" disabled={!hasValidCoordinates}>
                  Sort: Nearest {hasValidCoordinates ? "" : "(GPS needed)"}
                </option>
                <option value="rating">Sort: Highest Rated</option>
                <option value="reviews">Sort: Most Reviewed</option>
              </select>

              <span style={{ fontSize: 13, color: "var(--sd-muted)", fontWeight: 600 }} className="sd-tabular">
                {loading ? "Loading…" : `${total} verified ${total === 1 ? "result" : "results"}`}
              </span>
            </div>
          </div>

          {showFilters && (
            <div className="sd-card" style={{ padding: 16, marginTop: 12, display: "grid", gap: 12 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
                <div className="sd-field">
                  <label htmlFor="search-cat-select">Category</label>
                  <select
                    id="search-cat-select"
                    className="sd-select"
                    value={subcategoryId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSubcategoryId(val);
                      setCategorySlugFilter("");
                      setSubcategorySlugFilter("");
                      setPage(1);
                      pushSearchUrl({ subcategoryId: val, categorySlug: "", subcategorySlug: "", page: 1 });
                    }}
                  >
                    <option value="">All categories</option>
                    {allSubcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.categoryName} — {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sd-field">
                  <label htmlFor="search-city-input">City</label>
                  <input
                    id="search-city-input"
                    className="sd-input"
                    value={cityFilter}
                    onChange={(e) => {
                      setCityFilter(e.target.value);
                      setExplicitCityActive(false);
                      setPage(1);
                    }}
                    placeholder="Shrirampur, Shirdi, Pune…"
                  />
                </div>

                <div className="sd-field">
                  <label htmlFor="search-rating-select">Minimum Rating</label>
                  <select
                    id="search-rating-select"
                    className="sd-select"
                    value={String(minRating)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMinRating(val);
                      setPage(1);
                      pushSearchUrl({ minRating: val, page: 1 });
                    }}
                  >
                    <option value="0">Any rating</option>
                    <option value="3.5">3.5★ & above</option>
                    <option value="4">4.0★ & above</option>
                    <option value="4.5">4.5★ & above</option>
                  </select>
                </div>
              </div>

              {hasValidCoordinates && (
                <div className="sd-pill-row">
                  <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 600 }}>Distance:</span>
                  {[2, 5, 15].map((km) => (
                    <button
                      key={km}
                      type="button"
                      className={`sd-pill-btn ${maxDistanceKm === km ? "is-active" : ""}`}
                      onClick={() => {
                        setMaxDistanceKm(maxDistanceKm === km ? null : km);
                        setPage(1);
                      }}
                    >
                      Within {km} km
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {loading ? (
          <LoadingState title="Fetching live listings…" description="Querying SahiDukkaan backend directory." />
        ) : apiError ? (
          <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void executeSearch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={cityFilter ? `No listings found in ${cityFilter}` : "No listings match your current search & filters"}
            description={
              cityFilter
                ? `We do not substitute businesses from outside ${cityFilter}. Clear the city filter or try another town.`
                : "No verified businesses matched in the database for these criteria. Try clearing city, radius, or category filters."
            }
            actions={
              <>
                <button
                  type="button"
                  className="sd-btn sd-btn-lime sd-btn-sm"
                  onClick={() => {
                    setCityFilter("");
                    setExplicitCityActive(false);
                    setCategorySlugFilter("");
                    setSubcategorySlugFilter("");
                    setSubcategoryId("");
                    setMinRating(0);
                    setMaxDistanceKm(null);
                    setQueryInput("");
                    setPage(1);
                    router.push("/search");
                  }}
                >
                  Reset All Filters
                </button>
                <Link href="/categories" className="sd-btn sd-btn-secondary sd-btn-sm">
                  Browse Categories
                </Link>
                <Link href="/business/new" className="sd-btn sd-btn-secondary sd-btn-sm">
                  + List a Business
                </Link>
              </>
            }
          />
        ) : (
          <>
            <div className="sd-grid-3">
              {items.map((business) => (
                <BusinessCard key={business.id} business={business} userLocation={locationState} />
              ))}
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              onPageChange={(p) => {
                setPage(p);
                pushSearchUrl({ page: p });
              }}
            />
          </>
        )}
      </div>

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocationChange={(next) => {
          setLocationState(next);
          setExplicitCityActive(false);
          if (next.city) {
            setCityFilter(next.city);
            pushSearchUrl({ city: next.city, explicitCity: false, page: 1 });
          } else {
            setCityFilter("");
            pushSearchUrl({ city: "", explicitCity: false, page: 1 });
          }
        }}
      />
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<main className="sd-page"><div className="sd-container"><LoadingState /></div></main>}>
      <SearchResultsContent />
    </Suspense>
  );
}
