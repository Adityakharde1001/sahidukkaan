"use client";

import { useState } from "react";

interface BusinessLocationProps {
  businessName: string;
  address: string;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export default function BusinessLocation({
  businessName,
  address,
  area,
  city,
  state,
  pincode,
  latitude,
  longitude,
}: BusinessLocationProps) {
  const [copied, setCopied] = useState(false);

  const fullAddressLines = [
    address,
    area,
    [city, state].filter(Boolean).join(", "),
    pincode ? `PIN: ${pincode}` : null,
  ].filter(Boolean);

  const fullAddressString = fullAddressLines.join(", ");

  const mapsUrl =
    latitude != null && longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${businessName}, ${fullAddressString}`
        )}`;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(fullAddressString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <article className="detail-card business-location-card">
      <div className="card-header">
        <h2 className="card-title">Location & Address</h2>
      </div>

      <div className="location-content-body">
        <div className="address-block">
          <p className="address-street">📍 {address}</p>
          {area && <p className="address-area">{area}</p>}
          {(city || state || pincode) && (
            <p className="address-city-state">
              {[city, state].filter(Boolean).join(", ")}
              {pincode ? ` — ${pincode}` : ""}
            </p>
          )}
        </div>

        <div className="location-actions-row">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="location-directions-btn"
          >
            <span>Open in Google Maps ↗</span>
          </a>

          <button
            type="button"
            onClick={copyAddress}
            className="location-copy-btn"
          >
            {copied ? "✓ Copied" : "Copy Address"}
          </button>
        </div>
      </div>
    </article>
  );
}
