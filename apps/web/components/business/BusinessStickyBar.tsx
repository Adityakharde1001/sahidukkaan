"use client";

interface BusinessStickyBarProps {
  businessName: string;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address: string;
  city?: string | null;
}

export default function BusinessStickyBar({
  businessName,
  phone,
  latitude,
  longitude,
  address,
  city,
}: BusinessStickyBarProps) {
  const mapsUrl =
    latitude != null && longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [businessName, address, city].filter(Boolean).join(", ")
        )}`;

  return (
    <aside className="mobile-sticky-action-bar" aria-label="Mobile actions">
      {phone && (
        <a href={`tel:${phone}`} className="sticky-btn sticky-call-btn">
          <span>📞 Call Now</span>
        </a>
      )}

      <a
        href={mapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="sticky-btn sticky-directions-btn"
      >
        <span>📍 Directions</span>
      </a>

      <button
        type="button"
        onClick={() => {
          document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" });
        }}
        className="sticky-btn sticky-review-btn"
      >
        <span>✍ Review</span>
      </button>
    </aside>
  );
}
