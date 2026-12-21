"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import type { Business } from "@/types/business";
import { resolveMediaUrl, saveBusinessBookmark, unsaveBusinessBookmark } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import { isBusinessSaved, SAVED_CHANGE_EVENT, toggleSavedBusinessId } from "@/lib/saved";
import { calculateDistanceKm, formatDistanceLabel, type LocationState } from "@/lib/location";
import StatusBadge from "./StatusBadge";
import RatingBadge from "./RatingBadge";

interface BusinessCardProps {
  business: Business;
  userLocation?: LocationState | null;
  showSaveButton?: boolean;
  showOpenStatus?: boolean;
  isSponsored?: boolean;
}

const DAY_NAMES = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

function computeVerifiedOpenNow(business: Business): { isOpen: boolean; label: string } | null {
  if (!business.hours || business.hours.length === 0) return null;
  const now = new Date();
  const today = DAY_NAMES[now.getDay()];
  const row = business.hours.find((h) => h.dayOfWeek === today);
  if (!row) return null;
  if (row.isClosed) return { isOpen: false, label: "Closed today" };

  const [oh, om] = row.openTime.split(":").map(Number);
  const [ch, cm] = row.closeTime.split(":").map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const openMins = oh * 60 + (om || 0);
  const closeMins = ch * 60 + (cm || 0);

  if (currentMins >= openMins && currentMins < closeMins) {
    return { isOpen: true, label: "Open now" };
  }
  return { isOpen: false, label: "Closed now" };
}

export default function BusinessCard({
  business,
  userLocation,
  showSaveButton = true,
  showOpenStatus = true,
  isSponsored = false,
}: BusinessCardProps) {
  const [saved, setSaved] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSaved(isBusinessSaved(business.id));
    const onSavedChange = () => setSaved(isBusinessSaved(business.id));
    window.addEventListener(SAVED_CHANGE_EVENT, onSavedChange);
    return () => window.removeEventListener(SAVED_CHANGE_EVENT, onSavedChange);
  }, [business.id]);

  const rawPrimaryUrl =
    business.photos?.find((p) => p.isPrimary)?.url || business.photos?.[0]?.url;
  const primaryPhotoUrl = resolveMediaUrl(rawPrimaryUrl);

  const categoryName = business.subcategory?.category?.name
    ? `${business.subcategory.category.name} · ${business.subcategory.name}`
    : business.subcategory?.name ?? "Local Business";

  const locationText =
    [business.area, business.city].filter(Boolean).join(", ") ||
    business.address ||
    "Address listed inside";

  // Genuine Haversine distance preferring server multi-branch computation when provided
  const distanceKm =
    typeof business.distanceKm === "number"
      ? business.distanceKm
      : calculateDistanceKm(
          userLocation?.latitude,
          userLocation?.longitude,
          business.latitude,
          business.longitude
        );
  const distanceLabel = formatDistanceLabel(distanceKm);

  const openStatus = showOpenStatus ? computeVerifiedOpenNow(business) : null;

  async function handleSaveClick(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    const res = toggleSavedBusinessId(business.id);
    setSaved(res.saved);
    const { token } = getStoredAuth();
    if (token) {
      try {
        if (res.saved) await saveBusinessBookmark(business.id, token);
        else await unsaveBusinessBookmark(business.id, token);
      } catch {
        // Offline graceful fallback
      }
    }
  }

  return (
    <article className="sd-business-card">
      <div className="sd-business-media">
        <Link href={`/business/${business.id}`} style={{ display: "block", width: "100%", height: "100%" }}>
          {primaryPhotoUrl && !imgFailed ? (
            <img
              src={primaryPhotoUrl}
              alt={business.name}
              loading="lazy"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className="sd-business-placeholder">
              <span aria-hidden="true" style={{ fontSize: 24 }}>🏪</span>
              <span>{business.name}</span>
            </div>
          )}
        </Link>

        <div className="sd-business-badges-top">
          {isSponsored ? (
            <StatusBadge variant="sponsored">Sponsored</StatusBadge>
          ) : business.verificationStatus === "VERIFIED" ? (
            <StatusBadge variant="verified">Verified</StatusBadge>
          ) : null}
        </div>

        {showSaveButton && (
          <button
            type="button"
            className={`sd-business-save-btn ${saved ? "is-saved" : ""}`}
            onClick={handleSaveClick}
            aria-label={saved ? `Remove ${business.name} from saved` : `Save ${business.name}`}
            aria-pressed={saved}
            title={saved ? "Saved" : "Save place"}
          >
            {saved ? "♥" : "♡"}
          </button>
        )}
      </div>

      <Link href={`/business/${business.id}`} className="sd-business-body">
        <div>
          <h3 className="sd-business-title">{business.name}</h3>
          <p className="sd-business-category">{categoryName}</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <RatingBadge avgRating={business.avgRating} reviewCount={business.reviewCount} />
          {openStatus && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: openStatus.isOpen ? "var(--sd-olive-deep)" : "var(--sd-muted)",
              }}
            >
              · {openStatus.label}
            </span>
          )}
        </div>

        <div className="sd-business-meta-row">
          <p className="sd-business-location">
            <span>{locationText}</span>
          </p>
          {distanceLabel && (
            <span className="sd-distance-chip" title="Calculated distance from your selected coordinates">
              {distanceLabel}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}

