"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { searchBusinesses } from "@/lib/api";
import type { Business } from "@/types/business";

const quickSuggestions = [
  "Restaurants near me",
  "Good gym nearby",
  "Petrol pump",
  "Government hospital",
  "Police station",
  "Railway station",
];

export default function SearchExperience() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Business[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function runSearch(value = query) {
    const clean = value.trim();
    if (!clean) return;

    setQuery(clean);
    setLoading(true);
    setError("");
    setSearched(true);

    try {
      const data = await searchBusinesses(clean);
      setResults(data.items);
      setTotal(data.total);
    } catch {
      setResults([]);
      setTotal(0);
      setError("We couldn't reach SahiDukkaan right now. Make sure the API is running.");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void runSearch();
  }

  return (
    <section className="search-area" aria-label="Local discovery">
      <form className="search-box" onSubmit={onSubmit}>
        <span className="search-icon" aria-hidden="true">⌕</span>
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="What are you looking for?"
          aria-label="Search for a business or place"
        />
        {query && (
          <button type="button" className="clear-button" onClick={() => { setQuery(""); setResults([]); setSearched(false); }}>
            Clear
          </button>
        )}
        <button className="search-button" type="submit" disabled={loading}>
          {loading ? "Finding…" : "Search"}
        </button>
      </form>

      {!searched && (
        <div className="suggestion-row" aria-label="Popular searches">
          {quickSuggestions.map((item) => (
            <button key={item} onClick={() => void runSearch(item)}>{item}</button>
          ))}
        </div>
      )}

      {searched && (
        <div className="results-wrapper">
          <div className="step-badge">3</div>
          <div className="results-section">
            <div className="results-heading">
              <div>
                <p className="eyebrow">Around you</p>
                <h2>{total ? `${total} places worth exploring` : `Nothing matched "${query}" yet`}</h2>
            </div>
            <span className="recommendation-pill">Quality + Near</span>
          </div>

          {error && <div className="status-card error">{error}</div>}

          {!loading && !error && results.length === 0 && (
            <div className="status-card">
              <strong>Let’s try another way.</strong>
              <p>Try a simpler name, service, category, or nearby place.</p>
            </div>
          )}

          <div className="business-grid">
            {results.map((business) => (
              <Link key={business.id} href={`/business/${business.id}`} className="business-card-link">
                <article className="business-card">
                  <div className="business-image">
                    {business.photos?.[0]?.url ? (
                      <img src={business.photos[0].url} alt={business.name} />
                    ) : (
                      <div className="image-placeholder">SahiDukkaan</div>
                    )}
                    {business.verificationStatus === "VERIFIED" && (
                      <span className="verified-badge">✓ Verified</span>
                    )}
                  </div>
                  <div className="business-content">
                    <div className="business-title-row">
                      <h3>{business.name}</h3>
                      <span className="distance-dot" aria-hidden="true">•</span>
                    </div>
                    <p className="category">
                      {business.subcategory?.category?.name ?? business.subcategory?.name ?? "Local place"}
                    </p>
                    <p className="rating">
                      ★ {business.avgRating != null ? Number(business.avgRating).toFixed(1) : "New"}
                      {business.reviewCount != null && ` · ${business.reviewCount} reviews`}
                    </p>
                    <p className="location">
                      {business.area ?? business.city ?? business.address ?? "Location available"}
                    </p>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
