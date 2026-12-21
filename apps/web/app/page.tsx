"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import SearchExperience from "@/components/SearchExperience";
import BusinessCard from "@/components/ui/BusinessCard";
import CategoryIcon, { type CategoryIconKey } from "@/components/ui/CategoryIcon";
import LocationModal from "@/components/ui/LocationModal";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { ApiError, getPublicOffers, searchBusinesses } from "@/lib/api";
import {
  PRIMARY_MARKETPLACE_CATEGORIES,
  SECONDARY_MARKETPLACE_SHORTCUTS,
} from "@/lib/categories-catalog";
import {
  getCategoryLocaleMeta,
  getStoredLocale,
  getTranslations,
  LOCALE_CHANGE_EVENT,
  type SupportedLocale,
} from "@/lib/i18n";
import {
  calculateDistanceKm,
  formatHeroHeadlineCity,
  getStoredLocation,
  subscribeLocationChange,
  type LocationState,
} from "@/lib/location";
import { getRecentBusinesses, type RecentBusinessItem } from "@/lib/saved";
import type { Business, PromotionCampaign } from "@/types/business";

const TRUST_BENEFITS = [
  { icon: "verified", key: "verifiedBusinesses" },
  { icon: "offers", key: "localOffers" },
  { icon: "nearby", key: "nearbyResults" },
  { icon: "reviews", key: "trustedReviews" },
  { icon: "delivery", key: "homeDelivery" },
  { icon: "shield", key: "safeReliable" },
] as const;

export default function HomePage() {
  const [locationState, setLocationState] = useState<LocationState>({
    label: "",
    city: "",
    mode: "unset",
    updatedAt: 0,
  });
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const [nearbyBusinesses, setNearbyBusinesses] = useState<Business[]>([]);
  const [offers, setOffers] = useState<PromotionCampaign[]>([]);
  const [recentBusinesses, setRecentBusinesses] = useState<RecentBusinessItem[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  useEffect(() => {
    setLocationState(getStoredLocation());
    setRecentBusinesses(getRecentBusinesses());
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

  async function loadHomeFeeds(loc: LocationState) {
    setLoadingFeeds(true);
    setApiError(null);

    const hasCoords = typeof loc.latitude === "number" && typeof loc.longitude === "number";
    const city = loc.city && !loc.city.startsWith("Current location") ? loc.city.trim() : undefined;

    try {
      const [allRes, offerRes] = await Promise.all([
        searchBusinesses({
          city,
          ...(hasCoords ? { lat: loc.latitude, lng: loc.longitude } : {}),
          sort: hasCoords ? "nearest" : "relevance",
          pageSize: 6,
        }),
        getPublicOffers(city ? { locality: city } : undefined).catch(() => []),
      ]);

      // Strict city isolation: never silently substitute businesses from another town
      setNearbyBusinesses(allRes.items);
      setOffers(offerRes.slice(0, 3));
    } catch (err) {
      setNearbyBusinesses([]);
      setOffers([]);
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Could not connect to SahiDukkaan backend.",
      });
    } finally {
      setLoadingFeeds(false);
    }
  }

  useEffect(() => {
    void loadHomeFeeds(locationState);
  }, [locationState.city, locationState.latitude, locationState.longitude]);

  const sortedNearby = useMemo(() => {
    if (typeof locationState.latitude !== "number" || typeof locationState.longitude !== "number") {
      return nearbyBusinesses;
    }
    return [...nearbyBusinesses].sort((a, b) => {
      const da =
        typeof a.distanceKm === "number"
          ? a.distanceKm
          : calculateDistanceKm(locationState.latitude, locationState.longitude, a.latitude, a.longitude);
      const db =
        typeof b.distanceKm === "number"
          ? b.distanceKm
          : calculateDistanceKm(locationState.latitude, locationState.longitude, b.latitude, b.longitude);
      if (da !== null && db !== null && da !== db) return da - db;
      if (da !== null && db === null) return -1;
      if (da === null && db !== null) return 1;
      return (b.avgRating || 0) - (a.avgRating || 0);
    });
  }, [nearbyBusinesses, locationState.latitude, locationState.longitude]);

  const t = getTranslations(locale);
  const headlineCity = formatHeroHeadlineCity(locationState);

  function buildLocationHref(baseHref: string): string {
    if (!locationState.city) return baseHref;
    const joiner = baseHref.includes("?") ? "&" : "?";
    return `${baseHref}${joiner}city=${encodeURIComponent(locationState.city)}`;
  }

  return (
    <main>
      {/* APPROVED MARKETPLACE HERO COVER WITH DYNAMIC LOCATION & PHOTOGRAPHIC CATEGORIES */}
      <section className="sd-market-hero" aria-labelledby="home-hero-heading">
        <div className="sd-market-hero-media" aria-hidden="true">
          <img
            src="/images/hero-marketplace-collage.jpg"
            alt=""
            className="sd-market-hero-bg"
          />
          <div className="sd-market-hero-overlay" />
        </div>

        <div className="sd-market-hero-inner">
          <div className="sd-market-headline-wrap">
            <h1 id="home-hero-heading" className="sd-market-h1">
              <span>{t.heroLine1}</span>
              <br />
              <span className="sd-market-h1-city-row">
                {headlineCity
                  ? locale === "hi"
                    ? `सब कुछ ${headlineCity} ${t.inPrefix}।`
                    : locale === "mr"
                    ? `सर्व काही ${headlineCity} ${t.inPrefix}.`
                    : `All in ${headlineCity}.`
                  : locale === "hi"
                  ? "आपके आसपास।"
                  : locale === "mr"
                  ? "तुमच्या सभोवताली."
                  : "Right around you."}
                <svg
                  className="sd-market-swoosh"
                  viewBox="0 0 260 12"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8.5C68 2.2 192 2.2 257 8.5"
                    stroke="currentColor"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="sd-market-sub">{t.heroSubtitle}</p>
          </div>

          <SearchExperience
            mode="redirect"
            variant="hero"
            showQuickSuggestions={false}
            placeholder={t.searchPlaceholder}
            locationContext={locationState.label}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
          />

          {/* 11 Primary Photographic Category Cards */}
          <nav className="sd-cat-grid" aria-label={t.home.popularCategories}>
            {PRIMARY_MARKETPLACE_CATEGORIES.map((cat) => {
              const targetHref = buildLocationHref(cat.href);
              const isMore = cat.slug === "more-categories";
              const catLocale = getCategoryLocaleMeta(cat.slug, locale, cat.shortTitle, cat.description);
              return (
                <Link
                  key={cat.slug}
                  href={targetHref}
                  className={`sd-cat-card ${isMore ? "is-more" : ""}`}
                  aria-label={`${catLocale.title}${headlineCity ? ` ${t.inPrefix} ${headlineCity}` : ""}`}
                >
                  {cat.image && (
                    <img
                      src={cat.image}
                      alt=""
                      aria-hidden="true"
                      className="sd-cat-card-img"
                    />
                  )}
                  <div className="sd-cat-card-scrim" aria-hidden="true" />
                  <div className="sd-cat-card-content">
                    <span className="sd-cat-card-icon">
                      <CategoryIcon name={cat.iconKey} size={22} />
                    </span>
                    <span className="sd-cat-card-title">{catLocale.title}</span>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* 8 Secondary Shortcut Pills */}
          <nav className="sd-sec-pills" aria-label={t.home.browseMore}>
            {SECONDARY_MARKETPLACE_SHORTCUTS.map((cat) => {
              const catLocale = getCategoryLocaleMeta(cat.slug, locale, cat.shortTitle, cat.description);
              return (
                <Link
                  key={cat.slug}
                  href={buildLocationHref(cat.href)}
                  className="sd-sec-pill"
                  aria-label={`${catLocale.title}${headlineCity ? ` ${t.inPrefix} ${headlineCity}` : ""}`}
                >
                  <span className="sd-sec-pill-icon">
                    <CategoryIcon name={cat.iconKey} size={15} />
                  </span>
                  <span>{catLocale.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Trust & Benefits Strip */}
        <div className="sd-trust-strip" aria-label="SahiDukkaan trust promises">
          <div className="sd-trust-inner">
            {TRUST_BENEFITS.map((item) => (
              <div key={item.key} className="sd-trust-item">
                <span className="sd-trust-icon">
                  <CategoryIcon name={item.icon} size={17} />
                </span>
                <span>{t.home.benefits[item.key]}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LIVE DISCOVERY FEEDS BELOW THE FOLD (#FAF9F6 WARM BACKGROUND) */}

      {/* Section 1: Nearby Verified Businesses (Strict Location Matching) */}
      <section className="sd-home-section" aria-labelledby="home-nearby-heading">
        <div className="sd-section-head">
          <h2 id="home-nearby-heading">
            {t.home.nearbyHeading} {headlineCity ? `(${headlineCity})` : ""}
          </h2>
          <Link href={buildLocationHref("/search")} className="sd-btn sd-btn-secondary sd-btn-sm">
            {t.home.viewAll} →
          </Link>
        </div>

        {loadingFeeds ? (
          <LoadingState title={t.common.loading} />
        ) : apiError ? (
          <ApiErrorState
            isOffline={apiError.isOffline}
            description={apiError.message}
            onRetry={() => void loadHomeFeeds(locationState)}
          />
        ) : sortedNearby.length === 0 ? (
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
                <Link href="/business/new" className="sd-btn sd-btn-secondary sd-btn-sm">
                  + {t.home.listFirstBtn}
                </Link>
              </>
            }
          />
        ) : (
          <div className="sd-grid-3">
            {sortedNearby.map((business) => (
              <BusinessCard key={business.id} business={business} userLocation={locationState} />
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Active Local Offers (rendered only when live campaigns exist) */}
      {offers.length > 0 && (
        <section className="sd-home-section" aria-labelledby="home-offers-heading">
          <div className="sd-section-head">
            <h2 id="home-offers-heading">
              {t.home.offersHeading} {headlineCity ? `(${headlineCity})` : ""}
            </h2>
            <Link href="/offers" className="sd-btn sd-btn-secondary sd-btn-sm">
              {t.home.viewAll} →
            </Link>
          </div>

          <div className="sd-grid-3">
            {offers.map((offer) => (
              <article key={offer.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <StatusBadge variant="verified">
                    {offer.discountPercent
                      ? `${offer.discountPercent}% OFF`
                      : offer.discountFlat
                      ? `₹${Number(offer.discountFlat)} OFF`
                      : offer.offerType.replace(/_/g, " ")}
                  </StatusBadge>
                  {offer.isSponsored && <StatusBadge variant="sponsored">{t.common.sponsored}</StatusBadge>}
                </div>
                <strong style={{ fontSize: 16 }}>{offer.title}</strong>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)", lineHeight: 1.45 }}>
                  {offer.business?.name || t.nav.merchant}
                  {offer.targetLocality ? ` · ${offer.targetLocality}` : ""}
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                  {offer.couponCode ? (
                    <code className="sd-mono" style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, background: "var(--sd-soft-lime)", fontWeight: 700 }}>
                      {offer.couponCode}
                    </code>
                  ) : (
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>{t.offers}</span>
                  )}
                  <Link href="/offers" className="sd-btn sd-btn-lime sd-btn-sm">
                    {t.home.viewAll} →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Section 3: Recently Viewed Businesses */}
      {recentBusinesses.length > 0 && (
        <section className="sd-home-section" aria-labelledby="home-recent-heading">
          <div className="sd-section-head">
            <h2 id="home-recent-heading">{t.home.recentHeading}</h2>
          </div>

          <div className="sd-grid-3">
            {recentBusinesses.map((item) => (
              <Link key={item.id} href={`/business/${item.id}`} className="sd-card" style={{ padding: 16, display: "grid", gap: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15 }}>{item.name}</strong>
                  {item.verificationStatus === "VERIFIED" && <StatusBadge variant="verified">{t.common.verified}</StatusBadge>}
                </div>
                <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>{item.categoryLabel}</span>
                <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                  {[item.area, item.city].filter(Boolean).join(", ") || t.common.viewProfile}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Compact Merchant Strip */}
      <section className="sd-home-section">
        <div className="owner-banner" id="businesses" style={{ margin: 0 }}>
          <div>
            <h2>{t.portals.merchantTitle}</h2>
            <p>{t.portals.merchantTagline}</p>
          </div>
          <div className="owner-banner-actions">
            <Link href="/business/new" className="owner-banner-button">
              {t.nav.listBusiness} →
            </Link>
            <Link href="/merchant" className="owner-banner-secondary">
              {t.nav.merchant}
            </Link>
          </div>
        </div>
      </section>

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocationChange={(next) => setLocationState(next)}
      />
    </main>
  );
}
