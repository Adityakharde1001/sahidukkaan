"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getCategories, type Category } from "@/lib/api";
import {
  PRIMARY_MARKETPLACE_CATEGORIES,
  SECONDARY_MARKETPLACE_SHORTCUTS,
} from "@/lib/categories-catalog";
import { getCategoryLocaleMeta, useLocale } from "@/lib/i18n";
import { getStoredLocation, subscribeLocationChange, type LocationState } from "@/lib/location";
import CategoryIcon from "@/components/ui/CategoryIcon";
import { EmptyState, LoadingState } from "@/components/ui/StateCards";

export default function CategoriesDirectoryPage() {
  const { locale, t } = useLocale();
  const [locationState, setLocationState] = useState<LocationState>({
    label: "",
    city: "",
    mode: "unset",
    updatedAt: 0,
  });
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState("");
  const [showTaxonomy, setShowTaxonomy] = useState(false);

  useEffect(() => {
    setLocationState(getStoredLocation());
    const unsub = subscribeLocationChange(setLocationState);

    void getCategories()
      .then((cats) => setDbCategories(cats))
      .catch(() => setDbCategories([]))
      .finally(() => setLoading(false));

    return unsub;
  }, []);

  function appendCityParam(baseHref: string): string {
    if (!locationState.city) return baseHref;
    const joiner = baseHref.includes("?") ? "&" : "?";
    return `${baseHref}${joiner}city=${encodeURIComponent(locationState.city)}`;
  }

  const q = filterText.trim().toLowerCase();

  const combinedCategories = useMemo(() => {
    const primary = PRIMARY_MARKETPLACE_CATEGORIES.filter((c) => c.slug !== "more-categories");
    const all = [...primary, ...SECONDARY_MARKETPLACE_SHORTCUTS].map((c) => {
      const locMeta = getCategoryLocaleMeta(c.slug, locale, c.title, c.description);
      return { ...c, localTitle: locMeta.title, localDesc: locMeta.description };
    });
    if (!q) return all;
    return all.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.localTitle.toLowerCase().includes(q) ||
        c.localDesc.toLowerCase().includes(q)
    );
  }, [q, locale]);

  const filteredDb = useMemo(() => {
    if (!q) return dbCategories;
    return dbCategories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subcategories.some((s) => s.name.toLowerCase().includes(q))
    );
  }, [dbCategories, q]);

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ display: "grid", gap: 22 }}>
        <header className="sd-page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1>
              {t.nav.categories}{" "}
              <span style={{ color: "var(--sd-olive)" }}>
                {locationState.city ? `— ${locationState.city}` : ""}
              </span>
            </h1>
            <p>{t.home.popularCategories}</p>
          </div>
          <input
            type="search"
            className="sd-input"
            style={{ maxWidth: 280 }}
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter…"
            aria-label={t.nav.categories}
          />
        </header>

        {combinedCategories.length === 0 ? (
          <EmptyState
            title={t.common.noResults}
            actions={
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setFilterText("")}>
                {t.common.cancel}
              </button>
            }
          />
        ) : (
          <div className="sd-grid-4">
            {combinedCategories.map((cat) => (
              <Link
                key={cat.slug}
                href={appendCityParam(cat.href)}
                className="sd-card"
                style={{
                  padding: 16,
                  display: "grid",
                  gap: 8,
                  textDecoration: "none",
                  color: "inherit",
                  alignContent: "start",
                }}
                aria-label={`${cat.localTitle}${locationState.city ? ` ${t.inPrefix} ${locationState.city}` : ""}`}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--sd-olive)" }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      background: "var(--sd-soft-lime)",
                      display: "grid",
                      placeItems: "center",
                      flexShrink: 0,
                    }}
                  >
                    <CategoryIcon name={cat.iconKey} size={17} />
                  </span>
                  <strong style={{ fontSize: 15, color: "var(--sd-ink)" }}>{cat.localTitle}</strong>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)", lineHeight: 1.45 }}>
                  {cat.localDesc}
                </p>
              </Link>
            ))}
          </div>
        )}

        <section style={{ borderTop: "1px solid var(--sd-border)", paddingTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>{t.nav.categories} ({dbCategories.length})</h2>
            {!q && (
              <button
                type="button"
                className="sd-btn sd-btn-secondary sd-btn-sm"
                aria-expanded={showTaxonomy}
                onClick={() => setShowTaxonomy((v) => !v)}
              >
                {showTaxonomy ? "▲" : `${t.home.viewAll} (${dbCategories.length}) ▾`}
              </button>
            )}
          </div>

          {(showTaxonomy || Boolean(q)) && (
            loading ? (
              <LoadingState title={t.common.loading} />
            ) : filteredDb.length === 0 ? (
              <EmptyState title={t.common.noResults} />
            ) : (
              <div className="sd-grid-3">
                {filteredDb.map((cat) => (
                  <article key={cat.id} className="sd-card" style={{ padding: 16, display: "grid", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 15 }}>{cat.name}</h3>
                      <Link
                        href={appendCityParam(`/search?categorySlug=${encodeURIComponent(cat.slug)}`)}
                        style={{ fontSize: 12, fontWeight: 700, color: "var(--sd-deep-olive)" }}
                      >
                        {t.home.viewAll} →
                      </Link>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {cat.subcategories.map((sub) => (
                        <Link
                          key={sub.id}
                          href={appendCityParam(`/search?subcategoryId=${encodeURIComponent(sub.id)}`)}
                          className="sd-badge sd-badge-neutral"
                          style={{ textDecoration: "none", fontWeight: 600 }}
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )
          )}
        </section>
      </div>
    </main>
  );
}
