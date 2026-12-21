"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import type { BusinessService } from "@/types/business";
import { createBookingRequest, resolveMediaUrl } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import StatusBadge from "@/components/ui/StatusBadge";

interface BusinessServicesProps {
  businessId: string;
  businessName: string;
  businessType?: string;
  supportsOrdering?: boolean;
  supportsBookings?: boolean;
  services: BusinessService[];
}

export type CartItem = {
  cartKey: string;
  serviceId: string;
  businessId: string;
  businessName: string;
  name: string;
  unitPrice: number;
  variantName?: string;
  addonNames?: string[];
  quantity: number;
};

const CART_KEY = "sahidukkaan_consumer_cart";

function dietaryBadge(diet?: string | null) {
  if (!diet) return null;
  if (diet === "VEG") return { label: "● Veg", color: "#23834A", bg: "#eef8f0" };
  if (diet === "NON_VEG") return { label: "▲ Non-Veg", color: "#b42318", bg: "#fef2f2" };
  if (diet === "EGGETARIAN") return { label: "◆ Egg", color: "#8C5D15", bg: "#fef8ec" };
  if (diet === "VEGAN") return { label: "🌱 Vegan", color: "#193B29", bg: "#eef8f0" };
  return null;
}

export default function BusinessServices({
  businessId,
  businessName,
  businessType,
  supportsOrdering = true,
  supportsBookings = false,
  services = [],
}: BusinessServicesProps) {
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [selectedAddons, setSelectedAddons] = useState<Record<string, string[]>>({});
  const [cartNotice, setCartNotice] = useState("");
  const [cartWarning, setCartWarning] = useState("");

  // Booking widget state (when business.supportsBookings is enabled)
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [bookingType, setBookingType] = useState<"TABLE" | "APPOINTMENT">(
    businessType === "FOOD" ? "TABLE" : "APPOINTMENT"
  );
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(19, 30, 0, 0);
    return tomorrow.toISOString().slice(0, 16);
  });
  const [partySize, setPartySize] = useState(2);
  const [customerPhone, setCustomerPhone] = useState("");
  const [bookingNotes, setBookingNotes] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const groupedServices = useMemo(() => {
    const groups = new Map<string, BusinessService[]>();
    for (const svc of services) {
      const cat = svc.categoryName?.trim() || "General";
      const list = groups.get(cat) || [];
      list.push(svc);
      groups.set(cat, list);
    }
    return Array.from(groups.entries());
  }, [services]);

  function computeEffectivePrice(service: BusinessService): number {
    let base = Number(service.price || 0);
    if (Array.isArray(service.variants) && service.variants.length > 0) {
      const chosenName = selectedVariants[service.id] ?? service.variants[0]?.name;
      const vMatch = service.variants.find((v) => v.name === chosenName);
      if (vMatch) base += Number(vMatch.priceDelta || 0);
    }
    const chosenAddons = selectedAddons[service.id] || [];
    if (Array.isArray(service.addons) && chosenAddons.length > 0) {
      for (const aName of chosenAddons) {
        const aMatch = service.addons.find((a) => a.name === aName);
        if (aMatch) base += Number(aMatch.price || 0);
      }
    }
    return Math.max(0, Math.round(base * 100) / 100);
  }

  function toggleAddon(serviceId: string, addonName: string) {
    setSelectedAddons((prev) => {
      const current = prev[serviceId] || [];
      const exists = current.includes(addonName);
      return {
        ...prev,
        [serviceId]: exists ? current.filter((x) => x !== addonName) : [...current, addonName],
      };
    });
  }

  function addItemToConsumerCart(service: BusinessService) {
    if (service.price == null || Number(service.price) <= 0) return;
    if (service.isAvailable === false || (service.stockQty !== null && service.stockQty !== undefined && service.stockQty <= 0)) {
      return;
    }

    const variantName =
      Array.isArray(service.variants) && service.variants.length > 0
        ? selectedVariants[service.id] ?? service.variants[0]?.name
        : undefined;
    const addonNames = (selectedAddons[service.id] || []).slice().sort();
    const unitPrice = computeEffectivePrice(service);
    const cartKey = `${service.id}::${variantName || ""}::${addonNames.join("+")}`;

    setCartWarning("");
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      const existing: CartItem[] = Array.isArray(parsed) ? parsed : [];

      const otherBiz = existing.find((x) => x.businessId !== businessId);
      let baseList = existing;
      if (otherBiz) {
        baseList = [];
        setCartWarning(`Replaced previous cart items from "${otherBiz.businessName}" with "${businessName}".`);
      }

      const existingRow = baseList.find((x) => x.cartKey === cartKey);
      const updated: CartItem[] = existingRow
        ? baseList.map((x) =>
            x.cartKey === cartKey ? { ...x, quantity: x.quantity + 1, unitPrice } : x
          )
        : [
            ...baseList,
            {
              cartKey,
              serviceId: service.id,
              businessId,
              businessName,
              name: service.name,
              unitPrice,
              variantName,
              addonNames: addonNames.length > 0 ? addonNames : undefined,
              quantity: 1,
            },
          ];

      localStorage.setItem(CART_KEY, JSON.stringify(updated));
      setCartNotice(
        `Added "${service.name}"${variantName ? ` (${variantName})` : ""} to cart (₹${unitPrice.toLocaleString("en-IN")}).`
      );
      setTimeout(() => setCartNotice(""), 3500);
    } catch {
      // Ignore storage failures
    }
  }

  async function handleBookingSubmit(e: FormEvent) {
    e.preventDefault();
    const auth = getStoredAuth();
    if (!auth.token) {
      setBookingFeedback({ ok: false, text: "Please log in first to submit a reservation or booking." });
      return;
    }
    setBookingBusy(true);
    setBookingFeedback(null);
    try {
      const iso = new Date(bookingDate).toISOString();
      await createBookingRequest(
        businessId,
        {
          bookingType,
          bookingDate: iso,
          partySize,
          customerPhone: customerPhone.trim(),
          notes: bookingNotes.trim() || undefined,
        },
        auth.token
      );
      setBookingFeedback({
        ok: true,
        text: "Reservation request sent! Track confirmation status on your Orders & Bookings page.",
      });
      setBookingNotes("");
    } catch (err) {
      setBookingFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to submit booking request.",
      });
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <article className="detail-card business-services-card" id="services">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            {businessType === "FOOD" ? "Menu, Dishes & Dining Services" : "Products, Menu & Services"}
          </h2>
          <p className="card-subtitle">Live catalogue & pricing managed directly by {businessName}</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span className="card-badge">
            {services.length} {services.length === 1 ? "item" : "items"}
          </span>
          {supportsBookings && (
            <button
              type="button"
              className="sd-btn sd-btn-forest sd-btn-sm"
              onClick={() => setShowBookingForm((v) => !v)}
            >
              {showBookingForm
                ? "Close Booking Form"
                : businessType === "FOOD"
                  ? "Reserve a Table"
                  : "Book Appointment"}
            </button>
          )}
        </div>
      </div>

      {supportsBookings && showBookingForm && (
        <div className="sd-card" style={{ padding: 18, marginBottom: 18, background: "var(--sd-bg)" }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>
            {bookingType === "TABLE" ? "Request Table Reservation" : "Book an Appointment"}
          </h3>
          <form onSubmit={handleBookingSubmit} className="sd-form-grid">
            <div className="sd-grid-2">
              <div className="sd-field">
                <label htmlFor="bk-type">Booking Type</label>
                <select
                  id="bk-type"
                  className="sd-select"
                  value={bookingType}
                  onChange={(e) => setBookingType(e.target.value as "TABLE" | "APPOINTMENT")}
                >
                  <option value="TABLE">Table Reservation</option>
                  <option value="APPOINTMENT">Service Appointment</option>
                </select>
              </div>
              <div className="sd-field">
                <label htmlFor="bk-date">Date & Time</label>
                <input
                  id="bk-date"
                  type="datetime-local"
                  className="sd-input"
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                />
              </div>
            </div>
            <div className="sd-grid-2">
              <div className="sd-field">
                <label htmlFor="bk-party">Guests / People</label>
                <input
                  id="bk-party"
                  type="number"
                  min={1}
                  max={30}
                  className="sd-input"
                  value={partySize}
                  onChange={(e) => setPartySize(Number(e.target.value) || 1)}
                />
              </div>
              <div className="sd-field">
                <label htmlFor="bk-phone">Contact Phone</label>
                <input
                  id="bk-phone"
                  className="sd-input"
                  required
                  minLength={10}
                  maxLength={15}
                  placeholder="10-digit mobile number"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                />
              </div>
            </div>
            <div className="sd-field">
              <label htmlFor="bk-notes">Special Request (optional)</label>
              <input
                id="bk-notes"
                className="sd-input"
                placeholder="e.g. Window table, vegetarian preference, consultation reason"
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
              />
            </div>

            {bookingFeedback && (
              <div className={`sd-state-card ${bookingFeedback.ok ? "is-info" : "is-error"}`} style={{ padding: "10px 14px" }}>
                <span style={{ fontSize: 13 }}>{bookingFeedback.text}</span>
                {bookingFeedback.ok && (
                  <div style={{ marginTop: 8 }}>
                    <Link href="/orders" className="sd-btn sd-btn-forest sd-btn-sm">View My Bookings →</Link>
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={bookingBusy}>
                {bookingBusy ? "Sending Request…" : "Submit Booking Request"}
              </button>
            </div>
          </form>
        </div>
      )}

      {(cartNotice || cartWarning) && (
        <div
          className="sd-state-card is-info"
          style={{
            padding: "10px 14px",
            marginBottom: 14,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ fontSize: 13 }}>
            {cartWarning && <div style={{ color: "#8C5D15", fontWeight: 600 }}>{cartWarning}</div>}
            {cartNotice && <div>{cartNotice}</div>}
          </div>
          <Link href="/orders" className="sd-btn sd-btn-forest sd-btn-sm">
            Checkout & Orders →
          </Link>
        </div>
      )}

      {!services || services.length === 0 ? (
        <p className="text-muted" style={{ margin: 0, fontSize: 14 }}>
          No menu items, products, or service catalogue items have been listed by {businessName} yet.
        </p>
      ) : (
        <div style={{ display: "grid", gap: 22 }}>
          {groupedServices.map(([categoryTitle, categoryItems]) => (
            <div key={categoryTitle}>
              <h3 style={{ margin: "0 0 12px", fontSize: 14, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--sd-olive-deep)" }}>
                {categoryTitle} ({categoryItems.length})
              </h3>
              <div className="services-grid">
                {categoryItems.map((service) => {
                  const hasPrice = service.price != null && Number(service.price) > 0;
                  const outOfStock =
                    service.isAvailable === false ||
                    (service.stockQty !== null && service.stockQty !== undefined && service.stockQty <= 0);
                  const diet = dietaryBadge(service.dietaryType);
                  const computedPrice = computeEffectivePrice(service);

                  return (
                    <div key={service.id} className="service-card" style={{ display: "grid", gap: 10 }}>
                      <div className="service-header" style={{ alignItems: "flex-start", gap: 10 }}>
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          {service.imageUrl && (
                            <img
                              src={resolveMediaUrl(service.imageUrl)}
                              alt={service.name}
                              style={{ width: 52, height: 52, borderRadius: 8, objectFit: "cover", border: "1px solid var(--sd-border)" }}
                            />
                          )}
                          <div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 }}>
                              {diet && (
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 700,
                                    color: diet.color,
                                    background: diet.bg,
                                    padding: "2px 7px",
                                    borderRadius: 6,
                                  }}
                                >
                                  {diet.label}
                                </span>
                              )}
                              {service.itemType && service.itemType !== "SERVICE" && (
                                <span style={{ fontSize: 11, color: "var(--sd-muted)", fontWeight: 600 }}>
                                  {service.itemType}
                                </span>
                              )}
                              {service.stockQty != null && (
                                <StatusBadge variant={service.stockQty > 0 ? "info" : "rejected"}>
                                  {service.stockQty > 0 ? `${service.stockQty} left` : "Out of Stock"}
                                </StatusBadge>
                              )}
                            </div>
                            <h4 className="service-title" style={{ margin: 0 }}>{service.name}</h4>
                          </div>
                        </div>

                        {hasPrice ? (
                          <span className="service-price-tag sd-tabular">
                            ₹{computedPrice.toLocaleString("en-IN")}
                          </span>
                        ) : service.price === 0 ? (
                          <span className="sd-badge sd-badge-success">Free / Included</span>
                        ) : null}
                      </div>

                      {service.description && <p className="service-description" style={{ margin: 0 }}>{service.description}</p>}

                      {Array.isArray(service.variants) && service.variants.length > 0 && (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--sd-muted)" }}>Portion/Variant:</span>
                          {service.variants.map((v) => {
                            const active = (selectedVariants[service.id] ?? service.variants![0]?.name) === v.name;
                            return (
                              <button
                                key={v.name}
                                type="button"
                                onClick={() => setSelectedVariants((prev) => ({ ...prev, [service.id]: v.name }))}
                                className={`sd-pill-btn ${active ? "is-active" : ""}`}
                                style={{ minHeight: 28, padding: "2px 10px", fontSize: 12 }}
                              >
                                {v.name} {v.priceDelta !== 0 ? `(${v.priceDelta > 0 ? "+" : ""}₹${v.priceDelta})` : ""}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {Array.isArray(service.addons) && service.addons.length > 0 && (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--sd-muted)" }}>Add-ons:</span>
                          {service.addons.map((a) => {
                            const checked = (selectedAddons[service.id] || []).includes(a.name);
                            return (
                              <label key={a.name} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, cursor: "pointer" }}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAddon(service.id, a.name)}
                                />
                                {a.name} (+₹{a.price})
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {hasPrice && supportsOrdering !== false && (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
                          {outOfStock ? (
                            <span style={{ fontSize: 12, color: "var(--sd-error)", fontWeight: 600 }}>
                              Currently unavailable
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="sd-btn sd-btn-lime sd-btn-sm"
                              onClick={() => addItemToConsumerCart(service)}
                            >
                              + Add to Cart (₹{computedPrice.toLocaleString("en-IN")})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
