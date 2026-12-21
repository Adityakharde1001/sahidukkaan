export type LocationMode = "unset" | "gps" | "manual";

export type LocationState = {
  label: string;
  city: string;
  area?: string;
  latitude?: number;
  longitude?: number;
  mode: LocationMode;
  updatedAt: number;
};

export const LOCATION_STORAGE_KEY = "sahidukkaan_location";
export const DEFAULT_CITY_STORAGE_KEY = "sahidukkaan_default_city";
export const LOCATION_CHANGE_EVENT = "sahidukkaan:location-change";

export const SUPPORTED_CITIES = [
  { city: "Shrirampur", state: "Maharashtra", label: "Shrirampur, Maharashtra", isLaunchMarket: true },
  { city: "Shirdi", state: "Maharashtra", label: "Shirdi, Maharashtra", isLaunchMarket: false },
  { city: "Rahuri", state: "Maharashtra", label: "Rahuri, Maharashtra", isLaunchMarket: false },
  { city: "Ahmednagar", state: "Maharashtra", label: "Ahmednagar, Maharashtra", isLaunchMarket: false },
  { city: "Nashik", state: "Maharashtra", label: "Nashik, Maharashtra", isLaunchMarket: false },
  { city: "Pune", state: "Maharashtra", label: "Pune, Maharashtra", isLaunchMarket: false },
  { city: "Mumbai", state: "Maharashtra", label: "Mumbai, Maharashtra", isLaunchMarket: false },
  { city: "Bengaluru", state: "Karnataka", label: "Bengaluru, Karnataka", isLaunchMarket: false },
  { city: "Hyderabad", state: "Telangana", label: "Hyderabad, Telangana", isLaunchMarket: false },
  { city: "Delhi", state: "Delhi NCR", label: "Delhi NCR", isLaunchMarket: false },
] as const;

export const SHRIRAMPUR_LOCALITIES = [
  "Ward No. 7 / Main Road, Shrirampur",
  "Shivaji Chowk, Shrirampur",
  "Belapur Road, Shrirampur",
  "Gondhavani Road, Shrirampur",
  "Newasa Road, Shrirampur",
  "MIDC Area, Shrirampur",
] as const;

export const DEFAULT_LOCATION_STATE: LocationState = {
  label: "",
  city: "",
  mode: "unset",
  updatedAt: 0,
};

export function extractCityFromLabel(raw: string): string {
  const clean = raw.trim();
  if (!clean) return "";
  const parts = clean.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return clean;
  // If second part looks like a known state name, prefer the first segment as city
  const last = parts[parts.length - 1];
  if (last.toLowerCase() === "maharashtra" || last.toLowerCase() === "karnataka" || last.toLowerCase() === "india") {
    return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  }
  return parts.length > 1 ? parts[parts.length - 1] : parts[0];
}

export function getStoredLocation(): LocationState {
  if (typeof window === "undefined") return DEFAULT_LOCATION_STATE;

  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCATION_STATE;

    if (raw.startsWith("{")) {
      const parsed = JSON.parse(raw) as Partial<LocationState>;
      if (parsed && typeof parsed.label === "string") {
        return {
          label: parsed.label,
          city: typeof parsed.city === "string" ? parsed.city : extractCityFromLabel(parsed.label),
          area: typeof parsed.area === "string" ? parsed.area : undefined,
          latitude: typeof parsed.latitude === "number" && Number.isFinite(parsed.latitude) ? parsed.latitude : undefined,
          longitude: typeof parsed.longitude === "number" && Number.isFinite(parsed.longitude) ? parsed.longitude : undefined,
          mode: parsed.mode === "gps" || parsed.mode === "manual" ? parsed.mode : "manual",
          updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
        };
      }
    }

    // Legacy string migration
    return {
      label: raw,
      city: raw.startsWith("Current location") ? "" : extractCityFromLabel(raw),
      mode: raw.startsWith("Current location") ? "gps" : "manual",
      updatedAt: Date.now(),
    };
  } catch {
    return DEFAULT_LOCATION_STATE;
  }
}

export function setStoredLocation(next: LocationState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
    if (next.city) {
      localStorage.setItem(DEFAULT_CITY_STORAGE_KEY, next.city);
    }
    window.dispatchEvent(new CustomEvent(LOCATION_CHANGE_EVENT, { detail: next }));
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredLocation(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LOCATION_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(LOCATION_CHANGE_EVENT, { detail: DEFAULT_LOCATION_STATE }));
  } catch {
    // Ignore
  }
}

export function subscribeLocationChange(callback: (state: LocationState) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handler = () => callback(getStoredLocation());
  window.addEventListener(LOCATION_CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(LOCATION_CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

/**
 * Computes genuine Haversine distance in kilometers.
 * Returns null if any coordinate is missing or invalid. Never fabricates distances.
 */
export function calculateDistanceKm(
  userLat?: number | null,
  userLng?: number | null,
  targetLat?: number | null,
  targetLng?: number | null
): number | null {
  if (
    typeof userLat !== "number" ||
    typeof userLng !== "number" ||
    typeof targetLat !== "number" ||
    typeof targetLng !== "number" ||
    !Number.isFinite(userLat) ||
    !Number.isFinite(userLng) ||
    !Number.isFinite(targetLat) ||
    !Number.isFinite(targetLng)
  ) {
    return null;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(targetLat - userLat);
  const dLon = toRad(targetLng - userLng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(userLat)) * Math.cos(toRad(targetLat)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

const LOCATION_PHRASE_STOPWORDS = new Set([
  "me",
  "here",
  "nearby",
  "stock",
  "bulk",
  "budget",
  "general",
  "india",
  "city",
  "town",
  "area",
  "hindi",
  "english",
  "marathi",
]);

/**
 * Extracts explicit location intents such as "hospitals in Pune" or "best salon in Shirdi"
 * without mutating the user's persisted browsing location.
 */
export function parseSearchLocationIntent(rawQuery: string): {
  cleanedQuery: string;
  explicitCity?: string;
} {
  const trimmed = rawQuery.trim();
  if (!trimmed) return { cleanedQuery: "" };

  const prepMatch = trimmed.match(/^(.*?)\s+(?:in|near|around|at)\s+([A-Za-z][A-Za-z\s]{1,28})$/i);
  if (prepMatch) {
    const subject = prepMatch[1].trim();
    const candidate = prepMatch[2].trim().replace(/[.,!?]+$/, "");
    const candLower = candidate.toLowerCase();

    if (candidate.length >= 3 && !LOCATION_PHRASE_STOPWORDS.has(candLower)) {
      const normalizedCity =
        SUPPORTED_CITIES.find((c) => c.city.toLowerCase() === candLower)?.city ||
        candidate.charAt(0).toUpperCase() + candidate.slice(1);
      return {
        cleanedQuery: subject || trimmed,
        explicitCity: normalizedCity,
      };
    }
  }

  return { cleanedQuery: trimmed };
}

/**
 * Resolves the display town/city for the dynamic hero headline ("All in [City].")
 * Never returns a hardcoded fallback city when unset.
 */
export function formatHeroHeadlineCity(loc: LocationState): string | null {
  if (loc.city?.trim()) return loc.city.trim();
  if (loc.mode === "manual" && loc.label?.trim() && !loc.label.startsWith("Current location")) {
    return extractCityFromLabel(loc.label) || loc.label.trim();
  }
  return null;
}

