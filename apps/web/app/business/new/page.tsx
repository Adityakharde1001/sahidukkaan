"use client";

import { useEffect, useState, FormEvent } from "react";
import Link from "next/link";
import { ApiError, createBusiness, getCategories, getMe, type Category } from "@/lib/api";
import { getStoredAuth, setStoredAuth, updateStoredUser, type AuthUser } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { getStoredLocation, subscribeLocationChange } from "@/lib/location";
import type { Business, BusinessType } from "@/types/business";
import BusinessPhotoManager from "@/components/business/BusinessPhotoManager";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState } from "@/components/ui/StateCards";
import "./business-new.css";

const BUSINESS_TYPES: Array<{ id: BusinessType; label: string; icon: string; desc: string }> = [
  { id: "RETAIL", label: "Local Shop / Retail", icon: "🛍️", desc: "Kirana, apparel, footwear, electronics, pharmacy" },
  { id: "FOOD", label: "Restaurant / Food Outlet", icon: "🍽️", desc: "Dining, café, bakery, street food (FSSAI applicable)" },
  { id: "SERVICE", label: "Local Service Provider", icon: "🔧", desc: "Salon, repair, electrician, clinic, opticals" },
  { id: "WHOLESALER", label: "Wholesaler / B2B Supplier", icon: "📦", desc: "Bulk trade supply & regional distribution" },
];

export default function NewBusinessPage() {
  const { t } = useLocale();
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState("");
  const [businessType, setBusinessType] = useState<BusinessType>("RETAIL");
  const [supportsOrdering, setSupportsOrdering] = useState(false);
  const [supportsBookings, setSupportsBookings] = useState(false);
  const [supportsWholesale, setSupportsWholesale] = useState(false);
  const [gstNumber, setGstNumber] = useState("");
  const [fssaiNumber, setFssaiNumber] = useState("");

  // Form Fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Shrirampur");
  const [state, setState] = useState("Maharashtra");
  const [pincode, setPincode] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [createdBusiness, setCreatedBusiness] = useState<Business | null>(null);
  const [isPhotoManagerOpen, setIsPhotoManagerOpen] = useState(false);
  const [showOptional, setShowOptional] = useState(false);

  async function loadCategoriesFromApi() {
    setCategoriesError(null);
    try {
      const cats = await getCategories();
      setCategories(cats);
      const firstSub = cats.flatMap((c) => c.subcategories)[0];
      if (firstSub && !selectedSubcategoryId) {
        setSelectedSubcategoryId(firstSub.id);
      }
    } catch (err) {
      setCategories([]);
      setCategoriesError(
        err instanceof ApiError && err.isNetworkError
          ? "Cannot reach SahiDukkaan API to load live categories. Check API connection."
          : err instanceof Error
          ? err.message
          : "Failed to load categories."
      );
    }
  }

  useEffect(() => {
    setMounted(true);
    const auth = getStoredAuth();
    setToken(auth.token);
    setCurrentUser(auth.user);
    if (auth.user?.email) setEmail(auth.user.email);

    const loc = getStoredLocation();
    if (loc.city && !loc.city.startsWith("Current location")) {
      setCity(loc.city);
    }
    const unsubLoc = subscribeLocationChange((next) => {
      if (next.city && !next.city.startsWith("Current location")) {
        setCity(next.city);
      }
    });

    if (auth.token) {
      void loadCategoriesFromApi();
    }

    return unsubLoc;
  }, []);

  function handleBusinessTypeSelect(nextType: BusinessType) {
    setBusinessType(nextType);
    if (nextType === "WHOLESALER") {
      setSupportsWholesale(true);
    } else if (nextType === "FOOD") {
      setShowOptional(true);
    }
  }

  function detectCurrentCoords() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
      },
      () => {
        setError("Location permission denied or unavailable. GPS remains optional.");
      }
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!token) return;

    if (!selectedSubcategoryId) {
      setError("Please select a valid category / subcategory.");
      return;
    }

    setLoading(true);
    try {
      const parsedLat = latitude.trim() ? Number(latitude.trim()) : undefined;
      const parsedLng = longitude.trim() ? Number(longitude.trim()) : undefined;

      const business = await createBusiness(
        {
          name: name.trim(),
          description: description.trim() || undefined,
          subcategoryId: selectedSubcategoryId,
          businessType,
          supportsOrdering,
          supportsBookings,
          supportsWholesale: businessType === "WHOLESALER" ? true : supportsWholesale,
          gstNumber: gstNumber.trim() || undefined,
          fssaiNumber: fssaiNumber.trim() || undefined,
          address: address.trim(),
          area: area.trim(),
          city: city.trim(),
          state: state.trim(),
          pincode: pincode.trim(),
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          website: website.trim() || undefined,
          latitude: parsedLat != null && Number.isFinite(parsedLat) ? parsedLat : undefined,
          longitude: parsedLng != null && Number.isFinite(parsedLng) ? parsedLng : undefined,
        },
        token
      );

      setCreatedBusiness(business);

      try {
        const refreshed = await getMe(token);
        setStoredAuth(refreshed.token, refreshed.user);
        setToken(refreshed.token);
        setCurrentUser(refreshed.user);
      } catch {
        if (currentUser && currentUser.role === "USER") {
          updateStoredUser({
            role: "OWNER",
            roles: Array.from(new Set([...(currentUser.roles ?? ["USER"]), "OWNER"])),
          });
          setCurrentUser({ ...currentUser, role: "OWNER" });
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create business listing.");
    } finally {
      setLoading(false);
    }
  }

  const allSubcategories = categories.flatMap((cat) =>
    cat.subcategories.map((sub) => ({
      ...sub,
      categoryName: cat.name,
    }))
  );

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.registration.pageTitle}</h1>
            <p>{t.registration.pageSubtitle}</p>
          </div>
        </header>

        {!token ? (
          <div className="sd-card" style={{ padding: 24, display: "grid", gap: 18 }}>
            <div style={{ display: "grid", gap: 6 }}>
              <StatusBadge variant="info">Protected Onboarding Workflow</StatusBadge>
              <h2 style={{ margin: 0, fontSize: 21 }}>{t.registration.authRequiredTitle}</h2>
              <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.55 }}>
                {t.registration.authRequiredDesc}
              </p>
            </div>

            <div className="sd-grid-2">
              <div style={{ padding: 14, borderRadius: 10, border: "1px solid var(--sd-border)", background: "var(--sd-surface-muted)" }}>
                <strong style={{ display: "block", fontSize: 14, marginBottom: 8 }}>{t.registration.whyAuthTitle}</strong>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 13, color: "var(--sd-muted)" }}>
                  {t.registration.whyAuthBullets.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div style={{ padding: 14, borderRadius: 10, border: "1px solid var(--sd-border)", background: "var(--sd-surface-muted)", display: "grid", gap: 6, fontSize: 13, color: "var(--sd-muted)" }}>
                <strong style={{ fontSize: 14, color: "var(--sd-ink)" }}>{t.registration.docChecklistTitle}</strong>
                <div>{t.registration.mandatoryDocs}</div>
                <div>{t.registration.conditionalDocs}</div>
                <div>{t.registration.optionalDocs}</div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <Link href="/login" className="sd-btn sd-btn-forest">{t.nav.login}</Link>
              <Link href="/signup" className="sd-btn sd-btn-lime">{t.nav.signup}</Link>
              <Link href="/merchant" className="sd-btn sd-btn-secondary sd-btn-sm">{t.nav.merchant} →</Link>
            </div>
          </div>
        ) : createdBusiness ? (
          <div className="sd-card" style={{ padding: 24, display: "grid", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <StatusBadge variant="pending">{createdBusiness.verificationStatus}</StatusBadge>
              <span className="sd-mono" style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                ID: {createdBusiness.id}
              </span>
            </div>

            <h2 style={{ margin: 0, fontSize: 22 }}>&quot;{createdBusiness.name}&quot;</h2>
            <p style={{ margin: 0, color: "var(--sd-muted)", lineHeight: 1.5, fontSize: 14 }}>
              Saved as <strong>{createdBusiness.verificationStatus}</strong>. Upload compliance documents inside Merchant Hub so moderators can complete verification and move your listing into public discovery.
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                className="sd-btn sd-btn-lime sd-btn-sm"
                onClick={() => setIsPhotoManagerOpen(true)}
              >
                Upload Photos
              </button>
              <Link href="/merchant" className="sd-btn sd-btn-forest sd-btn-sm">
                Upload Verification Docs in {t.nav.merchant} →
              </Link>
              <Link href={`/business/${createdBusiness.id}`} className="sd-btn sd-btn-secondary sd-btn-sm">
                {t.common.viewProfile}
              </Link>
            </div>

            <BusinessPhotoManager
              businessId={createdBusiness.id}
              businessName={createdBusiness.name}
              initialPhotos={createdBusiness.photos || []}
              isOpen={isPhotoManagerOpen}
              onClose={() => setIsPhotoManagerOpen(false)}
              onPhotosUpdated={(updated) =>
                setCreatedBusiness((prev) => (prev ? { ...prev, photos: updated } : prev))
              }
            />
          </div>
        ) : (
          <div className="sd-card" style={{ padding: 22, display: "grid", gap: 20 }}>
            {categoriesError && (
              <ApiErrorState
                isOffline={true}
                title="Live Categories Unavailable"
                description={categoriesError}
                onRetry={() => void loadCategoriesFromApi()}
              />
            )}

            {error && (
              <div className="sd-state-card is-error" role="alert">
                <h3>Submission issue</h3>
                <p>{error}</p>
              </div>
            )}

            <div className="sd-state-card is-info" style={{ padding: "12px 16px", display: "grid", gap: 4, fontSize: 13 }}>
              <strong>{t.registration.docChecklistTitle}</strong>
              <span>{t.registration.mandatoryDocs}</span>
              <span>{t.registration.conditionalDocs}</span>
              <span>{t.registration.optionalDocs}</span>
            </div>

            <form onSubmit={handleSubmit} className="sd-form-grid" style={{ gap: 20 }}>
              <section style={{ display: "grid", gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>{t.registration.step1}</h2>
                <div className="sd-grid-2">
                  {BUSINESS_TYPES.map((bt) => {
                    const selected = businessType === bt.id;
                    return (
                      <button
                        key={bt.id}
                        type="button"
                        onClick={() => handleBusinessTypeSelect(bt.id)}
                        className="sd-card"
                        style={{
                          padding: 12,
                          textAlign: "left",
                          cursor: "pointer",
                          borderColor: selected ? "var(--sd-olive)" : "var(--sd-border)",
                          background: selected ? "var(--sd-soft-lime)" : "var(--sd-bg)",
                          color: "var(--sd-ink)",
                        }}
                      >
                        <strong style={{ display: "block", fontSize: 14 }}>{bt.label}</strong>
                        <small style={{ color: selected ? "var(--sd-deep-olive)" : "var(--sd-muted)" }}>
                          {bt.desc}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section style={{ display: "grid", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>{t.registration.step2}</h2>
                <div className="sd-grid-2">
                  <div className="sd-field">
                    <label htmlFor="biz-name">Business Name *</label>
                    <input
                      id="biz-name"
                      className="sd-input"
                      placeholder="e.g. Sai Krupa Kirana Stores"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="sd-field">
                    <label htmlFor="biz-subcat">{t.nav.categories} *</label>
                    <select
                      id="biz-subcat"
                      className="sd-select"
                      value={selectedSubcategoryId}
                      onChange={(e) => setSelectedSubcategoryId(e.target.value)}
                      required
                    >
                      {allSubcategories.length === 0 ? (
                        <option value="">{t.common.loading}</option>
                      ) : (
                        allSubcategories.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.categoryName} — {sub.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                <div className="sd-grid-2">
                  <div className="sd-field">
                    <label htmlFor="biz-phone">Phone (10–15 digits)</label>
                    <input
                      id="biz-phone"
                      type="tel"
                      className="sd-input"
                      placeholder="e.g. 9822012345"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="biz-email">Email</label>
                    <input
                      id="biz-email"
                      type="email"
                      className="sd-input"
                      placeholder="contact@shop.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="sd-field">
                  <label htmlFor="biz-addr">Street Address *</label>
                  <input
                    id="biz-addr"
                    className="sd-input"
                    placeholder="Shop no., building, road / landmark"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </div>

                <div className="sd-grid-4">
                  <div className="sd-field">
                    <label htmlFor="biz-area">Area / Locality *</label>
                    <input
                      id="biz-area"
                      className="sd-input"
                      placeholder="e.g. Station Road"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="biz-city">City *</label>
                    <input
                      id="biz-city"
                      className="sd-input"
                      placeholder="Shrirampur"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="biz-state">State *</label>
                    <input
                      id="biz-state"
                      className="sd-input"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="biz-pin">Pincode *</label>
                    <input
                      id="biz-pin"
                      className="sd-input"
                      placeholder="413709"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </section>

              <div>
                <button
                  type="button"
                  className="sd-btn sd-btn-secondary sd-btn-sm"
                  aria-expanded={showOptional}
                  onClick={() => setShowOptional((v) => !v)}
                >
                  {showOptional ? t.registration.optionalToggleHide : t.registration.optionalToggleShow}
                </button>

                {showOptional && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--sd-border)", display: "grid", gap: 14 }}>
                    <div className="sd-field">
                      <label htmlFor="biz-desc">Description</label>
                      <textarea
                        id="biz-desc"
                        className="sd-textarea"
                        placeholder="Describe your products, services, wholesale MOQ terms, or seating..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={2000}
                      />
                    </div>

                    <div className="sd-grid-2">
                      <div className="sd-field">
                        <label htmlFor="biz-web">Website</label>
                        <input
                          id="biz-web"
                          type="url"
                          className="sd-input"
                          placeholder="https://myshop.in"
                          value={website}
                          onChange={(e) => setWebsite(e.target.value)}
                        />
                      </div>

                      <div style={{ display: "flex", alignItems: "flex-end" }}>
                        <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={detectCurrentCoords}>
                          Attach Current GPS Coordinates
                        </button>
                      </div>
                    </div>

                    {(latitude || longitude) && (
                      <div className="sd-grid-2">
                        <div className="sd-field">
                          <label htmlFor="biz-lat">Latitude</label>
                          <input id="biz-lat" className="sd-input sd-mono" value={latitude} onChange={(e) => setLatitude(e.target.value)} />
                        </div>
                        <div className="sd-field">
                          <label htmlFor="biz-lng">Longitude</label>
                          <input id="biz-lng" className="sd-input sd-mono" value={longitude} onChange={(e) => setLongitude(e.target.value)} />
                        </div>
                      </div>
                    )}

                    <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={supportsOrdering}
                          onChange={(e) => setSupportsOrdering(e.target.checked)}
                        />
                        Accept Consumer Orders / Menu
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={supportsBookings}
                          onChange={(e) => setSupportsBookings(e.target.checked)}
                        />
                        Table / Appointment Bookings
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={supportsWholesale || businessType === "WHOLESALER"}
                          onChange={(e) => setSupportsWholesale(e.target.checked)}
                        />
                        B2B Wholesale Supply
                      </label>
                    </div>

                    <div className="sd-grid-2">
                      <div className="sd-field">
                        <label htmlFor="biz-gst">GSTIN (Optional / B2B)</label>
                        <input
                          id="biz-gst"
                          className="sd-input sd-mono"
                          placeholder="e.g. 27AABCS1429B1ZS"
                          value={gstNumber}
                          onChange={(e) => setGstNumber(e.target.value)}
                          maxLength={25}
                        />
                      </div>
                      <div className="sd-field">
                        <label htmlFor="biz-fssai">
                          FSSAI Licence No. {businessType === "FOOD" ? "(Conditional for Food)" : "(Optional)"}
                        </label>
                        <input
                          id="biz-fssai"
                          className="sd-input sd-mono"
                          placeholder="14-digit FSSAI number"
                          value={fssaiNumber}
                          onChange={(e) => setFssaiNumber(e.target.value)}
                          maxLength={25}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", paddingTop: 14, borderTop: "1px solid var(--sd-border)" }}>
                <p style={{ margin: 0, fontSize: 12, color: "var(--sd-muted)", maxWidth: 480 }}>
                  {t.registration.verificationDisclaimer}
                </p>

                <button
                  type="submit"
                  className="sd-btn sd-btn-lime"
                  disabled={loading || !selectedSubcategoryId || !name.trim() || !address.trim() || !area.trim()}
                >
                  {loading ? t.registration.submittingBtn : t.registration.submitBtn}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
