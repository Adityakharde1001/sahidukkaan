"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getBusinessDetail, getSavedBusinesses, unsaveBusinessBookmark } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import { SAVED_STORAGE_KEY, SAVED_CHANGE_EVENT, getSavedBusinessIds, toggleSavedBusinessId } from "@/lib/saved";
import { getStoredLocation } from "@/lib/location";
import type { Business } from "@/types/business";
import BusinessCard from "@/components/ui/BusinessCard";
import { EmptyState, LoadingState } from "@/components/ui/StateCards";

export default function SavedPage() {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const { token } = getStoredAuth();
    const localIds = getSavedBusinessIds();

    if (token) {
      void getSavedBusinesses(token)
        .then((rows) => {
          setBusinesses(rows);
          const ids = rows.map((r) => r.id);
          setSavedIds(ids);
          try {
            localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(ids));
            window.dispatchEvent(new CustomEvent(SAVED_CHANGE_EVENT, { detail: ids }));
          } catch {
            // Ignore
          }
        })
        .catch(() => {
          setSavedIds(localIds);
        })
        .finally(() => setLoading(false));
      return;
    }

    setSavedIds(localIds);
    if (localIds.length > 0) {
      Promise.allSettled(localIds.map((id) => getBusinessDetail(id)))
        .then((results) => {
          const loaded: Business[] = [];
          for (const r of results) {
            if (r.status === "fulfilled" && r.value) loaded.push(r.value);
          }
          setBusinesses(loaded);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  async function handleRemove(id: string) {
    const res = toggleSavedBusinessId(id);
    setSavedIds(res.list);
    setBusinesses((prev) => prev.filter((b) => b.id !== id));
    const { token } = getStoredAuth();
    if (token) {
      try {
        await unsaveBusinessBookmark(id, token);
      } catch {
        // Ignore
      }
    }
  }

  if (!mounted) return null;

  const userLocation = getStoredLocation();

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Saved Places ({businesses.length || savedIds.length})</h1>
            <p>Your bookmarked restaurants, shops, clinics, and local services.</p>
          </div>
        </header>

        {loading ? (
          <LoadingState title="Loading saved places…" />
        ) : businesses.length > 0 ? (
          <div className="sd-grid-3">
            {businesses.map((business) => (
              <div key={business.id} style={{ display: "grid", gap: 8 }}>
                <BusinessCard business={business} userLocation={userLocation} showSaveButton={false} />
                <button
                  type="button"
                  className="sd-btn sd-btn-secondary sd-btn-sm"
                  onClick={() => void handleRemove(business.id)}
                >
                  Remove from Saved
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No saved places yet"
            description="When exploring local businesses or viewing a profile, click the heart icon (Save) to bookmark places here."
            actions={
              <Link href="/explore" className="sd-btn sd-btn-lime">
                Explore Nearby Places →
              </Link>
            }
          />
        )}
      </div>
    </main>
  );
}
