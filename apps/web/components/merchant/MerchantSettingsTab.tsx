"use client";

import { FormEvent, useEffect, useState } from "react";
import { updateBusiness } from "@/lib/api";
import type { Business, BusinessType } from "@/types/business";

interface MerchantSettingsTabProps {
  business: Business;
  token: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export default function MerchantSettingsTab({
  business,
  token,
  onRefresh,
  onNotify,
}: MerchantSettingsTabProps) {
  const [businessType, setBusinessType] = useState<BusinessType>(business.businessType || "RETAIL");
  const [supportsOrdering, setSupportsOrdering] = useState(Boolean(business.supportsOrdering));
  const [supportsBookings, setSupportsBookings] = useState(Boolean(business.supportsBookings));
  const [supportsDelivery, setSupportsDelivery] = useState(Boolean(business.supportsDelivery));
  const [supportsWholesale, setSupportsWholesale] = useState(Boolean(business.supportsWholesale));
  const [gstNumber, setGstNumber] = useState(business.gstNumber || "");
  const [fssaiNumber, setFssaiNumber] = useState(business.fssaiNumber || "");
  const [cuisineInput, setCuisineInput] = useState((business.cuisineTypes || []).join(", "));
  const [priceBand, setPriceBand] = useState<string>(business.priceBand ? String(business.priceBand) : "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBusinessType(business.businessType || "RETAIL");
    setSupportsOrdering(Boolean(business.supportsOrdering));
    setSupportsBookings(Boolean(business.supportsBookings));
    setSupportsDelivery(Boolean(business.supportsDelivery));
    setSupportsWholesale(Boolean(business.supportsWholesale));
    setGstNumber(business.gstNumber || "");
    setFssaiNumber(business.fssaiNumber || "");
    setCuisineInput((business.cuisineTypes || []).join(", "));
    setPriceBand(business.priceBand ? String(business.priceBand) : "");
  }, [business]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const cuisineTypes = cuisineInput
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      await updateBusiness(
        business.id,
        {
          businessType,
          supportsOrdering,
          supportsBookings,
          supportsDelivery,
          supportsWholesale,
          gstNumber: gstNumber.trim() || undefined,
          fssaiNumber: fssaiNumber.trim() || undefined,
          cuisineTypes,
          priceBand: priceBand ? Number(priceBand) : undefined,
        },
        token
      );
      await onRefresh();
      onNotify("Business workspace capabilities & compliance settings updated.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save workspace settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="sd-card" style={{ padding: 24, display: "grid", gap: 18 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 19 }}>Workspace Capabilities & Licences — {business.name}</h2>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
          Control how customers discover, order, reserve, or procure wholesale from your single canonical business ID.
        </p>
      </div>

      <div className="sd-grid-2">
        <div className="sd-field">
          <label htmlFor="set-btype">Business Model Type</label>
          <select
            id="set-btype"
            className="sd-select"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as BusinessType)}
          >
            <option value="RETAIL">Local Retail Shop</option>
            <option value="FOOD">Food & Dining / Restaurant / Café</option>
            <option value="SERVICE">Service / Healthcare / Fitness</option>
            <option value="WHOLESALER">Wholesale B2B Supplier</option>
            <option value="HYBRID">Hybrid (Retail + Wholesale / Food)</option>
          </select>
        </div>

        <div className="sd-field">
          <label htmlFor="set-priceband">Price Tier (1 = Budget, 4 = Premium)</label>
          <select
            id="set-priceband"
            className="sd-select"
            value={priceBand}
            onChange={(e) => setPriceBand(e.target.value)}
          >
            <option value="">Not specified</option>
            <option value="1">₹ Budget Friendly</option>
            <option value="2">₹₹ Moderate</option>
            <option value="3">₹₹₹ Upscale</option>
            <option value="4">₹₹₹₹ Fine / Premium</option>
          </select>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <label className="sd-card" style={{ padding: 12, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={supportsOrdering} onChange={(e) => setSupportsOrdering(e.target.checked)} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Enable Online Consumer Ordering</span>
        </label>
        <label className="sd-card" style={{ padding: 12, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={supportsBookings} onChange={(e) => setSupportsBookings(e.target.checked)} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Enable Table / Slot Reservations</span>
        </label>
        <label className="sd-card" style={{ padding: 12, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={supportsDelivery} onChange={(e) => setSupportsDelivery(e.target.checked)} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Offer Local Delivery</span>
        </label>
        <label className="sd-card" style={{ padding: 12, display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={supportsWholesale} onChange={(e) => setSupportsWholesale(e.target.checked)} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Operate B2B Wholesale Catalogue</span>
        </label>
      </div>

      <div className="sd-grid-2">
        <div className="sd-field">
          <label htmlFor="set-gst">GSTIN (optional)</label>
          <input id="set-gst" className="sd-input" placeholder="e.g. 27AAECS1234F1Z5" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} />
        </div>
        <div className="sd-field">
          <label htmlFor="set-fssai">FSSAI Licence Number (for Food outlets)</label>
          <input id="set-fssai" className="sd-input" placeholder="e.g. 11523012000123" value={fssaiNumber} onChange={(e) => setFssaiNumber(e.target.value)} />
        </div>
      </div>

      <div className="sd-field">
        <label htmlFor="set-cuisines">Cuisines / Specialties (comma separated)</label>
        <input
          id="set-cuisines"
          className="sd-input"
          placeholder="e.g. Maharashtrian, North Indian, Biryani, South Indian"
          value={cuisineInput}
          onChange={(e) => setCuisineInput(e.target.value)}
        />
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" className="sd-btn sd-btn-lime" disabled={saving}>
          {saving ? "Saving Settings…" : "Save Capability Settings"}
        </button>
      </div>
    </form>
  );
}

