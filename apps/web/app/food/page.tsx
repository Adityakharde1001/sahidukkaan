"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ApiError, searchBusinesses } from "@/lib/api";
import { getStoredLocation, subscribeLocationChange, type LocationState } from "@/lib/location";
import type { Business } from "@/types/business";
import BusinessCard from "@/components/ui/BusinessCard";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import "./food.css";

const foodCategories = [
  { label: "Restaurants", keyword: "Restaurants" },
  { label: "Cafés", keyword: "Cafes" },
  { label: "Bakeries", keyword: "Bakeries" },
  { label: "Street Food", keyword: "Street Food" },
  { label: "Fast Food", keyword: "Fast Food" },
  { label: "Family Dining", keyword: "Family" },
  { label: "Fine Dining", keyword: "Fine Dining" },
  { label: "Sweets & Desserts", keyword: "Sweets" },
  { label: "Breakfast", keyword: "Breakfast" },
];

type FoodSort = "relevance" | "nearest" | "rating" | "reviews";

export default function FoodDiscoveryPage() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [sortBy, setSortBy] = useState<FoodSort>("relevance");

  const [results, setResults] = useState<Business[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  const [locationState, setLocationState] = useState<LocationState>({ label: "", city: "", mode: "unset", updatedAt: 0 });
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loc = getStoredLocation();
    setLocationState(loc);
    if (loc.latitude != null) setSortBy("nearest");
    return subscribeLocationChange((next) => setLocationState(next));
  }, []);

  async function runFoodSearch(
    searchTerm: string,
    ratingFilter?: number,
    cityName?: string,
    overrideSort?: FoodSort
  ) {
    setLoading(true);
    setApiError(null);

    const activeSort = overrideSort ?? sortBy;
    const trimmed = searchTerm.trim();
    const searchKeyword = trimmed && trimmed.toLowerCase() !== "food" ? trimmed : undefined;

    try {
      const data = await searchBusinesses({
        search: searchKeyword,
        categorySlug: "food-dining",
        city: cityName && !cityName.startsWith("Current location") ? cityName : undefined,
        minRating: ratingFilter,
        lat: locationState.latitude ?? undefined,
        lng: locationState.longitude ?? undefined,
        sort: activeSort,
        pageSize: 18,
      });

      setResults(data.items);
      setTotal(data.total);
    } catch (err) {
      setResults([]);
      setTotal(0);
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Could not load food spots right now.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runFoodSearch(query, minRating, locationState.city, sortBy);
  }, [locationState.city, locationState.latitude, locationState.longitude, sortBy]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSelectedCategory("");
    void runFoodSearch(query.trim(), minRating, locationState.city);
  }

  function handleCategoryClick(cat: (typeof foodCategories)[0]) {
    if (selectedCategory === cat.label) {
      setSelectedCategory("");
      setQuery("");
      void runFoodSearch("", minRating, locationState.city);
    } else {
      setSelectedCategory(cat.label);
      setQuery(cat.keyword);
      void runFoodSearch(cat.keyword, minRating, locationState.city);
    }
  }

  function handleRatingFilter(rating?: number) {
    setMinRating(rating);
    const activeSearch = query.trim() || selectedCategory || "";
    void runFoodSearch(activeSearch, rating, locationState.city);
  }

  function handleClear() {
    setQuery("");
    setSelectedCategory("");
    setMinRating(undefined);
    void runFoodSearch("", undefined, locationState.city);
  }

  const hasCoords = locationState.latitude != null && locationState.longitude != null;
  const displayedResults = results;

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>
              Food &amp; Dining{" "}
              <span style={{ color: "#8C5D15" }}>
                {locationState.city ? `in ${locationState.city}` : "near you"}
              </span>
            </h1>
            <p>Verified restaurants, cafés, bakeries, and local food spots.</p>
          </div>
          <Link href="/orders" className="sd-btn sd-btn-secondary sd-btn-sm">
            Orders &amp; Cart
          </Link>
        </header>

        <form className="search-box" style={{ maxWidth: "100%", marginBottom: 16 }} onSubmit={handleSearchSubmit} role="search">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants, cafés, biryani, pizza, breakfast..."
            aria-label="Search restaurants and food places"
          />
          {query && (
            <button type="button" className="clear-button" onClick={handleClear}>
              Clear
            </button>
          )}
          <button type="submit" disabled={loading || !query.trim()} className="search-button">
            {loading ? "Searching…" : "Search"}
          </button>
        </form>

        {/* Unified Food Style Filter Pills */}
        <div className="sd-pill-row" style={{ marginBottom: 16 }} aria-label="Dining categories">
          <button
            type="button"
            className={`sd-pill-btn ${!selectedCategory ? "is-active" : ""}`}
            onClick={handleClear}
          >
            All Food
          </button>
          {foodCategories.map((cat) => {
            const isSelected = selectedCategory === cat.label;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => handleCategoryClick(cat)}
                className={`sd-pill-btn ${isSelected ? "is-active" : ""}`}
                aria-pressed={isSelected}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Compact Rating & Sort Bar */}
        <section ref={resultsRef} aria-labelledby="food-results-heading">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
            <div className="sd-pill-row">
              <button
                type="button"
                onClick={() => handleRatingFilter(undefined)}
                className={`sd-pill-btn ${minRating === undefined ? "is-active" : ""}`}
              >
                All Ratings
              </button>
              <button
                type="button"
                onClick={() => handleRatingFilter(4)}
                className={`sd-pill-btn ${minRating === 4 ? "is-active" : ""}`}
              >
                4.0+★
              </button>
              <button
                type="button"
                onClick={() => handleRatingFilter(4.5)}
                className={`sd-pill-btn ${minRating === 4.5 ? "is-active" : ""}`}
              >
                4.5+★
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <select
                className="sd-select"
                style={{ minHeight: 36, width: "auto" }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FoodSort)}
                aria-label="Sort food results"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="nearest" disabled={!hasCoords}>
                  Sort: Nearest {hasCoords ? "" : "(GPS needed)"}
                </option>
                <option value="rating">Sort: Highest Rated</option>
                <option value="reviews">Sort: Most Reviewed</option>
              </select>

              <span id="food-results-heading" style={{ fontSize: 13, fontWeight: 600, color: "var(--sd-muted)" }} className="sd-tabular">
                {loading ? "Searching…" : `${displayedResults.length} of ${total} places`}
              </span>
            </div>
          </div>

          {loading ? (
            <LoadingState title="Finding verified food places…" />
          ) : apiError ? (
            <ApiErrorState
              isOffline={apiError.isOffline}
              description={apiError.message}
              onRetry={() => void runFoodSearch(query || "Food", minRating, locationState.city)}
            />
          ) : displayedResults.length === 0 ? (
            <EmptyState
              title={`No food places matched "${query || selectedCategory || "Food"}"`}
              description="Try another style or reset your filters."
              actions={
                <>
                  <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => void runFoodSearch("Restaurants")}>
                    Explore Restaurants
                  </button>
                  <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={handleClear}>
                    Reset
                  </button>
                </>
              }
            />
          ) : (
            <div className="sd-grid-3">
              {displayedResults.map((business) => (
                <BusinessCard
                  key={business.id}
                  business={business}
                  userLocation={locationState}
                  showOpenStatus={true}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
