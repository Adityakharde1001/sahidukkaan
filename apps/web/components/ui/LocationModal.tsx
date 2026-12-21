"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  SUPPORTED_CITIES,
  SHRIRAMPUR_LOCALITIES,
  extractCityFromLabel,
  getStoredLocation,
  setStoredLocation,
  clearStoredLocation,
  type LocationState,
} from "@/lib/location";

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLocationChange?: (next: LocationState) => void;
}

export default function LocationModal({
  isOpen,
  onClose,
  onLocationChange,
}: LocationModalProps) {
  const [manualInput, setManualInput] = useState("");
  const [current, setCurrent] = useState<LocationState>(() => getStoredLocation());
  const [geoStatus, setGeoStatus] = useState<"idle" | "loading" | "denied" | "unavailable">("idle");

  useEffect(() => {
    if (isOpen) {
      setCurrent(getStoredLocation());
      setGeoStatus("idle");
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function applyLocation(next: LocationState) {
    setStoredLocation(next);
    setCurrent(next);
    onLocationChange?.(next);
    onClose();
  }

  function handleGpsRequest() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoStatus("unavailable");
      return;
    }

    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        applyLocation({
          label: `Current location (${latitude.toFixed(3)}, ${longitude.toFixed(3)})`,
          city: "",
          latitude,
          longitude,
          mode: "gps",
          updatedAt: Date.now(),
        });
      },
      (error) => {
        setGeoStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 }
    );
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = manualInput.trim();
    if (!clean) return;
    applyLocation({
      label: clean,
      city: extractCityFromLabel(clean),
      mode: "manual",
      updatedAt: Date.now(),
    });
  }

  function handleClear() {
    clearStoredLocation();
    const empty: LocationState = { label: "", city: "", mode: "unset", updatedAt: 0 };
    setCurrent(empty);
    onLocationChange?.(empty);
    onClose();
  }

  return (
    <div className="sd-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="sd-location-modal-title">
      <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sd-modal-head">
          <div>
            <p className="eyebrow">Discovery Location</p>
            <h2 id="sd-location-modal-title">Where should we search?</h2>
          </div>
          <button type="button" className="sd-modal-close" onClick={onClose} aria-label="Close location modal">
            ×
          </button>
        </div>

        <div style={{ display: "grid", gap: 18 }}>
          {current.label && (
            <div className="sd-state-card" style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <small style={{ color: "var(--sd-muted)", fontWeight: 700, display: "block" }}>Current Selection</small>
                <strong style={{ fontSize: 14 }}>{current.label}</strong>
              </div>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={handleClear}>
                Reset
              </button>
            </div>
          )}

          {/* Browser GPS */}
          <button
            type="button"
            className="sd-btn sd-btn-lime"
            onClick={handleGpsRequest}
            disabled={geoStatus === "loading"}
            style={{ width: "100%", minHeight: 48, justifyContent: "space-between" }}
          >
            <span>⌖ {geoStatus === "loading" ? "Detecting browser coordinates…" : "Use my current GPS location"}</span>
            <span aria-hidden="true">→</span>
          </button>

          {geoStatus === "denied" && (
            <div className="sd-state-card is-warning" style={{ padding: 14 }}>
              <h3>Location Permission Denied</h3>
              <p>Browser access was blocked. Select your city or locality manually below.</p>
            </div>
          )}

          {geoStatus === "unavailable" && (
            <div className="sd-state-card is-warning" style={{ padding: 14 }}>
              <h3>Current Location Unavailable</h3>
              <p>GPS coordinates could not be determined. Enter your city or locality manually below.</p>
            </div>
          )}

          {/* Manual City / Locality */}
          <form onSubmit={handleManualSubmit} style={{ display: "grid", gap: 8 }}>
            <label htmlFor="sd-manual-loc-input" style={{ fontSize: 13, fontWeight: 700 }}>
              Search or enter city, town or locality
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="sd-manual-loc-input"
                className="sd-input"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Search e.g. Shirdi, Rahuri, Shrirampur, Nashik, Pune..."
              />
              <button type="submit" className="sd-btn sd-btn-muted" disabled={!manualInput.trim()}>
                Set location
              </button>
            </div>
          </form>

          {/* Suggested matching cities & towns */}
          <div>
            <p className="eyebrow" style={{ marginBottom: 8 }}>
              {manualInput.trim() ? "Matching Towns & Cities" : "Cities & Towns"}
            </p>
            <div className="sd-pill-row">
              {SUPPORTED_CITIES.filter(
                (item) =>
                  !manualInput.trim() ||
                  item.city.toLowerCase().includes(manualInput.trim().toLowerCase()) ||
                  item.label.toLowerCase().includes(manualInput.trim().toLowerCase())
              ).map((item) => (
                <button
                  key={item.city}
                  type="button"
                  className={`sd-pill-btn ${current.city.toLowerCase() === item.city.toLowerCase() ? "is-active" : ""}`}
                  onClick={() =>
                    applyLocation({
                      label: item.label,
                      city: item.city,
                      mode: "manual",
                      updatedAt: Date.now(),
                    })
                  }
                >
                  {item.city}
                  {item.isLaunchMarket ? " ★" : ""}
                </button>
              ))}
            </div>
          </div>

          {/* Shrirampur Launch Market Quick Localities */}
          <div>
            <p className="eyebrow" style={{ marginBottom: 8 }}>Shrirampur Launch Localities</p>
            <div className="sd-pill-row">
              {SHRIRAMPUR_LOCALITIES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`sd-pill-btn ${current.label === loc ? "is-active" : ""}`}
                  onClick={() =>
                    applyLocation({
                      label: loc,
                      city: "Shrirampur",
                      area: loc.split(",")[0].trim(),
                      mode: "manual",
                      updatedAt: Date.now(),
                    })
                  }
                >
                  {loc.replace(", Shrirampur", "")}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

