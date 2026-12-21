"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ApiError,
  getCategories,
  getSearchSuggestions,
  searchBusinesses,
  type Category,
} from "@/lib/api";
import {
  clearStoredLocation,
  extractCityFromLabel,
  getStoredLocation,
  parseSearchLocationIntent,
  setStoredLocation,
  subscribeLocationChange,
  SUPPORTED_CITIES,
  type LocationState,
} from "@/lib/location";
import {
  getStoredLocale,
  getTranslations,
  LOCALE_CHANGE_EVENT,
  type SupportedLocale,
} from "@/lib/i18n";
import type { Business, SearchSuggestionsResponse } from "@/types/business";
import BusinessCard from "./ui/BusinessCard";
import CategoryIcon from "./ui/CategoryIcon";
import { ApiErrorState, EmptyState, LoadingState } from "./ui/StateCards";

const quickSuggestions = [
  "Hospital near me",
  "Best salon in Shrirampur",
  "Electrician",
  "Petrol pump",
  "Mobile repair",
  "Grocery store",
  "Restaurants",
  "Biryani",
  "Wholesale grocery supplier",
];

interface SearchExperienceProps {
  suggestedQuery?: string;
  locationContext?: string;
  autoFocus?: boolean;
  placeholder?: string;
  mode?: "inline" | "redirect";
  variant?: "default" | "hero";
  showQuickSuggestions?: boolean;
  onOpenLocationModal?: () => void;
}

export default function SearchExperience({
  suggestedQuery = "",
  locationContext = "",
  autoFocus = false,
  placeholder,
  mode = "inline",
  variant = "default",
  showQuickSuggestions,
  onOpenLocationModal,
}: SearchExperienceProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Business[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [apiError, setApiError] = useState<{ message: string; isOffline: boolean } | null>(null);

  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [isQuickCityOpen, setIsQuickCityOpen] = useState(false);
  const [liveSuggestions, setLiveSuggestions] = useState<SearchSuggestionsResponse>({
    businesses: [],
    categories: [],
    services: [],
  });
  const [liveCategories, setLiveCategories] = useState<Category[]>([]);
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [locationState, setLocationState] = useState<LocationState>({
    label: "",
    city: "",
    mode: "unset",
    updatedAt: 0,
  });

  const containerRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastExecutedQuery = useRef("");

  useEffect(() => {
    setLocationState(getStoredLocation());
    setLocale(getStoredLocale());
    const unsubLoc = subscribeLocationChange((next) => setLocationState(next));
    function onLocaleChange(event: Event) {
      const nextLocale = (event as CustomEvent<SupportedLocale>).detail;
      if (nextLocale === "en" || nextLocale === "hi" || nextLocale === "mr") {
        setLocale(nextLocale);
      }
    }
    window.addEventListener(LOCALE_CHANGE_EVENT, onLocaleChange);
    return () => {
      unsubLoc();
      window.removeEventListener(LOCALE_CHANGE_EVENT, onLocaleChange);
    };
  }, []);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    getCategories()
      .then((cats) => setLiveCategories(cats))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = suggestedQuery.trim();
    if (trimmed && trimmed !== lastExecutedQuery.current) {
      setQuery(trimmed);
      void runSearch(trimmed);
    }
  }, [suggestedQuery]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setIsSuggestOpen(false);
        setIsQuickCityOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsSuggestOpen(false);
        setIsQuickCityOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  function resolveEffectiveCity(): string | undefined {
    if (locationState.city) return locationState.city;
    if (locationContext && !locationContext.startsWith("Current location")) {
      return extractCityFromLabel(locationContext);
    }
    return undefined;
  }

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setLiveSuggestions({ businesses: [], categories: [], services: [] });
      return;
    }

    const { cleanedQuery, explicitCity } = parseSearchLocationIntent(clean);
    const activeCity = explicitCity || resolveEffectiveCity();

    const timer = setTimeout(async () => {
      try {
        const res = await getSearchSuggestions(cleanedQuery, activeCity);
        setLiveSuggestions(res);
      } catch {
        setLiveSuggestions({ businesses: [], categories: [], services: [] });
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, locationState.city]);

  async function runSearch(value = query) {
    const clean = value.trim();
    setIsSuggestOpen(false);
    setIsQuickCityOpen(false);

    if (!clean) {
      if (mode === "redirect") {
        const savedCity = resolveEffectiveCity();
        const params = new URLSearchParams();
        if (savedCity) params.set("city", savedCity);
        const qs = params.toString();
        router.push(qs ? `/search?${qs}` : "/search");
      } else {
        inputRef.current?.focus();
      }
      return;
    }

    const { cleanedQuery, explicitCity } = parseSearchLocationIntent(clean);
    const savedCity = resolveEffectiveCity();
    const targetCity = explicitCity || savedCity;

    if (mode === "redirect") {
      const params = new URLSearchParams({ q: cleanedQuery });
      if (targetCity) params.set("city", targetCity);
      if (explicitCity) params.set("explicitCity", "1");
      router.push(`/search?${params.toString()}`);
      return;
    }

    lastExecutedQuery.current = clean;
    setQuery(clean);
    setLoading(true);
    setApiError(null);
    setSearched(true);

    try {
      const hasCoords =
        !explicitCity &&
        typeof locationState.latitude === "number" &&
        typeof locationState.longitude === "number";

      const data = await searchBusinesses({
        search: cleanedQuery,
        city: targetCity,
        ...(hasCoords ? { lat: locationState.latitude, lng: locationState.longitude } : {}),
        sort: hasCoords ? "nearest" : "relevance",
      });

      setResults(data.items);
      setTotal(data.total);
    } catch (err) {
      setResults([]);
      setTotal(0);
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Unable to load local listings right now.",
      });
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void runSearch();
  }

  function handleClear() {
    setQuery("");
    setResults([]);
    setTotal(0);
    setSearched(false);
    setApiError(null);
    setIsSuggestOpen(false);
    lastExecutedQuery.current = "";
    inputRef.current?.focus();
  }

  function handleQuickSelectCity(cityName: string, label: string) {
    setIsQuickCityOpen(false);
    if (!cityName) {
      clearStoredLocation();
      return;
    }
    setStoredLocation({
      city: cityName,
      label,
      mode: "manual",
      updatedAt: Date.now(),
    });
  }

  const t = getTranslations(locale);
  const resolvedPlaceholder = placeholder || t.searchPlaceholder;
  const displayQuickSuggestions = Boolean(showQuickSuggestions);

  const qLower = query.trim().toLowerCase();
  const fallbackCategoryMatches = liveCategories
    .filter((c) => !qLower || c.name.toLowerCase().includes(qLower))
    .slice(0, 4);

  const hasDropdownContent =
    isSuggestOpen &&
    (liveSuggestions.businesses.length > 0 ||
      liveSuggestions.categories.length > 0 ||
      liveSuggestions.services.length > 0 ||
      (qLower.length === 0 && fallbackCategoryMatches.length > 0));

  const currentCityName = locationState.city?.trim() || "";

  return (
    <section
      ref={containerRef}
      className={variant === "hero" ? "sd-hero-search-area" : "search-area"}
      aria-label="Universal local discovery search"
    >
      <form
        className={variant === "hero" ? "sd-hero-search-pill" : "search-box"}
        onSubmit={onSubmit}
        role="search"
      >
        <span className="search-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </span>

        <input
          ref={inputRef}
          value={query}
          onFocus={() => {
            setIsSuggestOpen(true);
            setIsQuickCityOpen(false);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsSuggestOpen(true);
          }}
          placeholder={resolvedPlaceholder}
          aria-label="Search for a business, service, product, dish or locality"
          aria-expanded={hasDropdownContent}
          autoComplete="off"
        />

        {query && (
          <button
            type="button"
            className="clear-button"
            onClick={handleClear}
            aria-label="Clear search"
          >
            Clear
          </button>
        )}

        {variant === "hero" && (
          <div className="sd-hero-loc-wrap">
            <button
              type="button"
              className="sd-hero-loc-btn"
              onClick={() => {
                setIsQuickCityOpen((prev) => !prev);
                setIsSuggestOpen(false);
              }}
              aria-haspopup="listbox"
              aria-expanded={isQuickCityOpen}
              aria-label="Select search city or area"
            >
              <CategoryIcon name="pin" size={16} />
              <span>
                {currentCityName ? `${t.inPrefix} ${currentCityName}` : t.selectCity}
              </span>
              <span aria-hidden="true" style={{ fontSize: 10 }}>▾</span>
            </button>

            {isQuickCityOpen && (
              <div className="sd-hero-loc-popover" role="listbox" aria-label="Quick city switcher">
                <p className="sd-hero-loc-title">Switch Browsing Town / City</p>
                <div className="sd-hero-loc-list">
                  {SUPPORTED_CITIES.map((item) => (
                    <button
                      key={item.city}
                      type="button"
                      role="option"
                      aria-selected={currentCityName.toLowerCase() === item.city.toLowerCase()}
                      className={`sd-hero-loc-opt ${
                        currentCityName.toLowerCase() === item.city.toLowerCase() ? "is-active" : ""
                      }`}
                      onClick={() => handleQuickSelectCity(item.city, item.label)}
                    >
                      <span>{item.city}</span>
                      <small>{item.state}</small>
                    </button>
                  ))}
                </div>
                <div className="sd-hero-loc-actions">
                  <button
                    type="button"
                    className="sd-hero-loc-modal-btn"
                    onClick={() => {
                      setIsQuickCityOpen(false);
                      onOpenLocationModal?.();
                    }}
                  >
                    📡 Use GPS or custom town…
                  </button>
                  {currentCityName && (
                    <button
                      type="button"
                      className="sd-hero-loc-clear-btn"
                      onClick={() => handleQuickSelectCity("", "")}
                    >
                      {t.allCities}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          className={variant === "hero" ? "sd-hero-search-cta" : "search-button"}
          type="submit"
          disabled={loading}
          aria-label="Submit search"
        >
          {loading ? "Searching…" : t.searchBtn}
        </button>

        {hasDropdownContent && (
          <div className="sd-autocomplete-dropdown" role="listbox" aria-label="Search suggestions">
            {liveSuggestions.businesses.length > 0 && (
              <div className="sd-suggestion-group">
                <p className="sd-suggestion-group-title">Businesses</p>
                {liveSuggestions.businesses.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="sd-suggestion-item"
                    onClick={() => {
                      setIsSuggestOpen(false);
                      router.push(`/business/${b.id}`);
                    }}
                  >
                    <span>🏪 {b.name}</span>
                    <small>{[b.area, b.city].filter(Boolean).join(", ")}</small>
                  </button>
                ))}
              </div>
            )}

            {liveSuggestions.categories.length > 0 ? (
              <div className="sd-suggestion-group">
                <p className="sd-suggestion-group-title">Categories</p>
                {liveSuggestions.categories.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    className="sd-suggestion-item"
                    onClick={() => void runSearch(sub.name)}
                  >
                    <span>🗂️ {sub.category ? `${sub.category.name} → ${sub.name}` : sub.name}</span>
                    <small>Category</small>
                  </button>
                ))}
              </div>
            ) : (
              qLower.length === 0 &&
              fallbackCategoryMatches.length > 0 && (
                <div className="sd-suggestion-group">
                  <p className="sd-suggestion-group-title">Popular Categories</p>
                  {fallbackCategoryMatches.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="sd-suggestion-item"
                      onClick={() => void runSearch(c.name)}
                    >
                      <span>{c.icon || "🗂️"} {c.name}</span>
                      <small>Category</small>
                    </button>
                  ))}
                </div>
              )
            )}

            {liveSuggestions.services.length > 0 && (
              <div className="sd-suggestion-group">
                <p className="sd-suggestion-group-title">Products & Services</p>
                {liveSuggestions.services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="sd-suggestion-item"
                    onClick={() => {
                      setIsSuggestOpen(false);
                      router.push(`/business/${s.businessId}`);
                    }}
                  >
                    <span>🔧 {s.name}</span>
                    <small>{s.business?.name || "Verified Business"}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      {displayQuickSuggestions && !searched && (
        <div className="suggestion-row" aria-label="Try searching for">
          <span className="suggestion-label">Try:</span>
          {quickSuggestions.map((item) => (
            <button key={item} type="button" onClick={() => void runSearch(item)}>
              {item}
            </button>
          ))}
        </div>
      )}

      {searched && mode === "inline" && (
        <div className="results-wrapper">
          <div className="results-section">
            <div className="results-heading">
              <div>
                <p className="eyebrow">
                  {locationContext || locationState.label
                    ? `Discovery around ${locationContext || locationState.label}`
                    : "Discovery Results"}
                </p>
                <h2>
                  {loading
                    ? `Searching for "${query}"…`
                    : apiError
                    ? "Search paused"
                    : total > 0
                    ? `${total} ${total === 1 ? "place" : "places"} found for "${query}"`
                    : `No places matched "${query}"`}
                </h2>
              </div>
              {total > 0 && !loading && (
                <Link href={`/search?q=${encodeURIComponent(query)}`} className="sd-btn sd-btn-secondary sd-btn-sm">
                  Advanced Filters & Sorting →
                </Link>
              )}
            </div>

            {loading && (
              <LoadingState
                title={`Searching SahiDukkaan for "${query}"…`}
                description="Checking verified local businesses, categories, services, and distances."
              />
            )}

            {apiError && !loading && (
              <ApiErrorState
                isOffline={apiError.isOffline}
                description={apiError.message}
                onRetry={() => void runSearch(query)}
              />
            )}

            {!loading && !apiError && results.length === 0 && (
              <EmptyState
                title={`No matching businesses found for "${query}"`}
                description="Try another locality (such as Shrirampur, Shirdi, or Pune), remove filters, or browse verified categories."
                actions={
                  <>
                    <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => void runSearch("Restaurants")}>
                      Explore Restaurants
                    </button>
                    <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => void runSearch("Hospital")}>
                      Hospitals
                    </button>
                    <Link href="/categories" className="sd-btn sd-btn-secondary sd-btn-sm">
                      Browse All Categories
                    </Link>
                  </>
                }
              />
            )}

            {!loading && !apiError && results.length > 0 && (
              <div className="business-grid">
                {results.map((business) => (
                  <BusinessCard key={business.id} business={business} userLocation={locationState} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
