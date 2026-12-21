"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SearchExperience from "@/components/SearchExperience";
import { PRIORITY_CATEGORIES, type CategoryTileItem } from "@/components/ui/CategoryTiles";
import { getStoredLocation, subscribeLocationChange, type LocationState } from "@/lib/location";

export default function ExplorePage() {
  const router = useRouter();
  const [locationState, setLocationState] = useState<LocationState>({ label: "", city: "", mode: "unset", updatedAt: 0 });
  const [suggestedSearch, setSuggestedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  useEffect(() => {
    setLocationState(getStoredLocation());
    return subscribeLocationChange((next) => setLocationState(next));
  }, []);

  function handleSelectCategory(cat: CategoryTileItem) {
    if (cat.route) {
      router.push(cat.route);
      return;
    }
    setSelectedCategory(cat.label);
    setSuggestedSearch(cat.keyword);
  }

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>
              Explore{" "}
              <span style={{ color: "var(--sd-olive)" }}>
                {locationState.city || "around you"}
              </span>
            </h1>
            <p>Search verified local shops, restaurants, clinics, and services.</p>
          </div>
        </header>

        <section id="explore-search" style={{ marginBottom: 20 }}>
          <SearchExperience
            suggestedQuery={suggestedSearch}
            showQuickSuggestions={false}
            locationContext={locationState.label}
            placeholder="Search shops, doctors, groceries, plumbers…"
          />
        </section>

        <div className="sd-pill-row" aria-label="Quick categories" style={{ marginBottom: 24 }}>
          {PRIORITY_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.label;
            return (
              <button
                key={cat.label}
                type="button"
                className={`sd-pill-btn ${isSelected ? "is-active" : ""}`}
                onClick={() => handleSelectCategory(cat)}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}