"use client";

import type { OperatingHours } from "@/types/business";

interface BusinessHeaderProps {
  name: string;
  categoryName?: string | null;
  subcategoryName?: string | null;
  area?: string | null;
  city?: string | null;
  avgRating: number;
  reviewCount: number;
  hours?: OperatingHours[];
}

const dayOfWeekMap: Record<number, string> = {
  0: "SUNDAY",
  1: "MONDAY",
  2: "TUESDAY",
  3: "WEDNESDAY",
  4: "THURSDAY",
  5: "FRIDAY",
  6: "SATURDAY",
};

export function getOpenStatus(hours: OperatingHours[] = []): {
  isOpen: boolean;
  label: string;
  sublabel: string;
} {
  if (!hours || hours.length === 0) {
    return { isOpen: false, label: "Hours not listed", sublabel: "Contact business for schedule" };
  }

  const now = new Date();
  const currentDayName = dayOfWeekMap[now.getDay()];
  const todayHours = hours.find((h) => h.dayOfWeek === currentDayName);

  if (!todayHours || todayHours.isClosed) {
    return { isOpen: false, label: "Closed today", sublabel: "Check weekly schedule below" };
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [openH, openM] = todayHours.openTime.split(":").map(Number);
  const [closeH, closeM] = todayHours.closeTime.split(":").map(Number);

  const openMinutes = openH * 60 + (openM || 0);
  const closeMinutes = closeH * 60 + (closeM || 0);

  function format12h(h: number, m: number) {
    const ampm = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    const minStr = m ? `:${String(m).padStart(2, "0")}` : ":00";
    return `${hour12}${minStr} ${ampm}`;
  }

  if (currentMinutes >= openMinutes && currentMinutes < closeMinutes) {
    return {
      isOpen: true,
      label: "Open Now",
      sublabel: `Closes at ${format12h(closeH, closeM)}`,
    };
  }

  if (currentMinutes < openMinutes) {
    return {
      isOpen: false,
      label: "Closed now",
      sublabel: `Opens at ${format12h(openH, openM)} today`,
    };
  }

  return {
    isOpen: false,
    label: "Closed for today",
    sublabel: "Opens tomorrow morning",
  };
}

export default function BusinessHeader({
  name,
  categoryName,
  subcategoryName,
  area,
  city,
  avgRating,
  reviewCount,
  hours = [],
}: BusinessHeaderProps) {
  const status = getOpenStatus(hours);
  const categoryPath = [categoryName, subcategoryName].filter(Boolean).join(" · ");
  const locationTag = [area, city].filter(Boolean).join(", ");
  const hasRating = avgRating != null && avgRating > 0;

  return (
    <header className="business-identity-header">
      <div className="identity-breadcrumbs">
        {categoryPath && <span className="identity-category">{categoryPath}</span>}
        {locationTag && (
          <>
            <span className="breadcrumb-separator" aria-hidden="true">·</span>
            <span className="identity-location-tag">📍 {locationTag}</span>
          </>
        )}
      </div>

      <div className="identity-main-row">
        <div className="identity-title-group">
          <h1>{name}</h1>
        </div>

        <div className="identity-meta-badges">
          {/* Rating Badge */}
          <div className="identity-rating-badge" aria-label={`Rating: ${hasRating ? avgRating.toFixed(1) : "New"}`}>
            <span className="rating-star" aria-hidden="true">★</span>
            <span className="rating-value">{hasRating ? Number(avgRating).toFixed(1) : "New"}</span>
            {reviewCount > 0 && (
              <span className="rating-count">({reviewCount} {reviewCount === 1 ? "review" : "reviews"})</span>
            )}
          </div>

          {/* Open/Closed Status Badge */}
          <div
            className={`identity-status-badge ${status.isOpen ? "is-open" : "is-closed"}`}
            title={status.sublabel}
          >
            <span className="status-indicator-dot" aria-hidden="true" />
            <span className="status-label-bold">{status.label}</span>
            <span className="status-sublabel">· {status.sublabel}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
