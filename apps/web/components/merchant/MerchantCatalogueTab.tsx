"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  createBusinessServiceItem,
  deleteBusinessServiceItem,
  updateBusinessServiceItem,
  upsertBusinessHours,
  type CatalogueAddon,
  type CatalogueVariant,
} from "@/lib/api";
import type { Business, BusinessService, OperatingHours } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/StateCards";

interface MerchantCatalogueTabProps {
  business: Business;
  token: string;
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

const WEEKDAYS: OperatingHours["dayOfWeek"][] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

type DayHourDraft = {
  dayOfWeek: OperatingHours["dayOfWeek"];
  openTime: string;
  closeTime: string;
  isClosed: boolean;
};

function parseVariantsInput(raw: string): CatalogueVariant[] | undefined {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;
  const parsed: CatalogueVariant[] = [];
  for (const part of parts) {
    const [namePart, deltaPart] = part.split(":").map((s) => s.trim());
    if (namePart) {
      const delta = Number(deltaPart || 0);
      parsed.push({ name: namePart, priceDelta: Number.isFinite(delta) ? delta : 0 });
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

function parseAddonsInput(raw: string): CatalogueAddon[] | undefined {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;
  const parsed: CatalogueAddon[] = [];
  for (const part of parts) {
    const [namePart, pricePart] = part.split(":").map((s) => s.trim());
    const price = Number(pricePart || 0);
    if (namePart && Number.isFinite(price) && price >= 0) {
      parsed.push({ name: namePart, price });
    }
  }
  return parsed.length > 0 ? parsed : undefined;
}

export default function MerchantCatalogueTab({
  business,
  token,
  onRefresh,
  onNotify,
}: MerchantCatalogueTabProps) {
  // Add catalogue item state
  const [name, setName] = useState("");
  const [itemType, setItemType] = useState<"DISH" | "PRODUCT" | "SERVICE">(
    business.businessType === "FOOD" ? "DISH" : "SERVICE"
  );
  const [categoryName, setCategoryName] = useState(
    business.businessType === "FOOD" ? "Main Course" : "General"
  );
  const [dietaryType, setDietaryType] = useState<"" | "VEG" | "NON_VEG" | "EGGETARIAN" | "VEGAN">(
    business.businessType === "FOOD" ? "VEG" : ""
  );
  const [priceStr, setPriceStr] = useState("");
  const [stockStr, setStockStr] = useState("");
  const [variantsStr, setVariantsStr] = useState("");
  const [addonsStr, setAddonsStr] = useState("");
  const [description, setDescription] = useState("");
  const [savingItem, setSavingItem] = useState(false);
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);

  // Weekly hours editor state
  const [hoursDraft, setHoursDraft] = useState<DayHourDraft[]>([]);
  const [savingHours, setSavingHours] = useState(false);

  useEffect(() => {
    const mapped = WEEKDAYS.map((day) => {
      const existing = (business.hours || []).find((h) => h.dayOfWeek === day);
      return {
        dayOfWeek: day,
        openTime: existing?.openTime || "09:00",
        closeTime: existing?.closeTime || "21:00",
        isClosed: existing?.isClosed ?? false,
      };
    });
    setHoursDraft(mapped);
  }, [business.id, business.hours]);

  async function handleAddCatalogueItem(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingItem(true);
    try {
      const parsedPrice = priceStr.trim() === "" ? null : Number(priceStr);
      const parsedStock = stockStr.trim() === "" ? null : Number.parseInt(stockStr, 10);

      await createBusinessServiceItem(
        business.id,
        {
          name: name.trim(),
          description: description.trim() || undefined,
          price: parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
          itemType,
          categoryName: categoryName.trim() || "General",
          dietaryType: dietaryType || null,
          variants: parseVariantsInput(variantsStr),
          addons: parseAddonsInput(addonsStr),
          stockQty: parsedStock !== null && Number.isFinite(parsedStock) ? parsedStock : null,
          isAvailable: true,
        },
        token
      );

      setName("");
      setPriceStr("");
      setStockStr("");
      setVariantsStr("");
      setAddonsStr("");
      setDescription("");
      await onRefresh();
      onNotify("Catalogue item published.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add catalogue item.");
    } finally {
      setSavingItem(false);
    }
  }

  async function toggleAvailability(svc: BusinessService) {
    setBusyServiceId(svc.id);
    try {
      await updateBusinessServiceItem(
        business.id,
        svc.id,
        { isAvailable: svc.isAvailable === false },
        token
      );
      await onRefresh();
      onNotify(`"${svc.name}" marked ${svc.isAvailable === false ? "available" : "unavailable"}.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update item availability.");
    } finally {
      setBusyServiceId(null);
    }
  }

  async function adjustStock(svc: BusinessService, delta: number) {
    setBusyServiceId(svc.id);
    try {
      const nextQty = Math.max(0, (svc.stockQty ?? 0) + delta);
      await updateBusinessServiceItem(business.id, svc.id, { stockQty: nextQty }, token);
      await onRefresh();
      onNotify(`Updated stock for "${svc.name}" to ${nextQty}.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update stock.");
    } finally {
      setBusyServiceId(null);
    }
  }

  async function handleDeleteItem(svc: BusinessService) {
    setBusyServiceId(svc.id);
    try {
      await deleteBusinessServiceItem(business.id, svc.id, token);
      await onRefresh();
      onNotify(`Deleted "${svc.name}".`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete item.");
    } finally {
      setBusyServiceId(null);
    }
  }

  async function handleSaveHours(e: FormEvent) {
    e.preventDefault();
    setSavingHours(true);
    try {
      await upsertBusinessHours(business.id, hoursDraft, token);
      await onRefresh();
      onNotify("Weekly operating hours saved.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save operating hours.");
    } finally {
      setSavingHours(false);
    }
  }

  const services = business.services || [];

  return (
    <div style={{ display: "grid", gap: 26 }}>
      {/* Add Menu / Product / Service Form */}
      <form onSubmit={handleAddCatalogueItem} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 19 }}>Add Menu Dish, Product or Service for {business.name}</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
            Set prices for instant online ordering, or leave price blank for custom-quote services.
          </p>
        </div>

        <div className="sd-grid-3">
          <div className="sd-field">
            <label htmlFor="cat-item-name">Item Name *</label>
            <input
              id="cat-item-name"
              className="sd-input"
              required
              placeholder="e.g. Paneer Tikka Masala"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="cat-item-type">Item Type</label>
            <select
              id="cat-item-type"
              className="sd-select"
              value={itemType}
              onChange={(e) => setItemType(e.target.value as "DISH" | "PRODUCT" | "SERVICE")}
            >
              <option value="DISH">Menu Dish / Food</option>
              <option value="PRODUCT">Retail Product</option>
              <option value="SERVICE">Local Service</option>
            </select>
          </div>
          <div className="sd-field">
            <label htmlFor="cat-item-section">Menu / Catalogue Section</label>
            <input
              id="cat-item-section"
              className="sd-input"
              placeholder="Starters, Main Course, Repairs..."
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
            />
          </div>
        </div>

        <div className="sd-grid-3">
          <div className="sd-field">
            <label htmlFor="cat-item-price">Base Price (₹)</label>
            <input
              id="cat-item-price"
              type="number"
              min={0}
              step="0.01"
              className="sd-input"
              placeholder="e.g. 220 (blank if quote-based)"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="cat-item-stock">Available Stock Qty (optional)</label>
            <input
              id="cat-item-stock"
              type="number"
              min={0}
              className="sd-input"
              placeholder="Blank = unlimited"
              value={stockStr}
              onChange={(e) => setStockStr(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="cat-item-diet">Dietary Tag (Food)</label>
            <select
              id="cat-item-diet"
              className="sd-select"
              value={dietaryType}
              onChange={(e) => setDietaryType(e.target.value as "" | "VEG" | "NON_VEG" | "EGGETARIAN" | "VEGAN")}
            >
              <option value="">Not applicable</option>
              <option value="VEG">Veg</option>
              <option value="NON_VEG">Non-Veg</option>
              <option value="EGGETARIAN">Eggetarian</option>
              <option value="VEGAN">Vegan</option>
            </select>
          </div>
        </div>

        <div className="sd-grid-2">
          <div className="sd-field">
            <label htmlFor="cat-item-variants">Variants (optional — Name:Delta, ...)</label>
            <input
              id="cat-item-variants"
              className="sd-input"
              placeholder="e.g. Half:-60, Full:0, Family:+120"
              value={variantsStr}
              onChange={(e) => setVariantsStr(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="cat-item-addons">Add-ons (optional — Name:Price, ...)</label>
            <input
              id="cat-item-addons"
              className="sd-input"
              placeholder="e.g. Extra Paneer:50, Butter Naan:40"
              value={addonsStr}
              onChange={(e) => setAddonsStr(e.target.value)}
            />
          </div>
        </div>

        <div className="sd-field">
          <label htmlFor="cat-item-desc">Description (optional)</label>
          <input
            id="cat-item-desc"
            className="sd-input"
            placeholder="Key ingredients, portion note, or service scope..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="submit" className="sd-btn sd-btn-lime" disabled={savingItem}>
            {savingItem ? "Adding Item…" : "+ Add Catalogue Item"}
          </button>
        </div>
      </form>

      {/* Existing Catalogue Items */}
      <section style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Current Catalogue ({services.length})</h2>
        {services.length === 0 ? (
          <EmptyState
            title="No catalogue items yet"
            description="Use the form above to add menu dishes, retail products, or services for customers."
          />
        ) : (
          services.map((svc) => (
            <div key={svc.id} className="sd-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong>{svc.name}</strong>
                  <span className="sd-badge sd-badge-neutral">{svc.categoryName || "General"}</span>
                  <span style={{ fontSize: 11, color: "var(--sd-muted)", fontWeight: 700 }}>{svc.itemType || "SERVICE"}</span>
                  <StatusBadge variant={svc.isAvailable === false ? "rejected" : "verified"}>
                    {svc.isAvailable === false ? "UNAVAILABLE" : "AVAILABLE"}
                  </StatusBadge>
                  {svc.stockQty != null && (
                    <StatusBadge variant={svc.stockQty > 0 ? "info" : "rejected"}>
                      Stock: {svc.stockQty}
                    </StatusBadge>
                  )}
                </div>
                <div style={{ fontSize: 13, color: "var(--sd-muted)", marginTop: 4 }}>
                  {svc.price != null ? `₹${Number(svc.price).toLocaleString("en-IN")}` : "Quote-based"}
                  {svc.dietaryType ? ` · ${svc.dietaryType}` : ""}
                  {Array.isArray(svc.variants) && svc.variants.length > 0
                    ? ` · ${svc.variants.length} variant(s)`
                    : ""}
                  {Array.isArray(svc.addons) && svc.addons.length > 0
                    ? ` · ${svc.addons.length} add-on(s)`
                    : ""}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="sd-btn sd-btn-secondary sd-btn-sm"
                  disabled={busyServiceId === svc.id}
                  onClick={() => void toggleAvailability(svc)}
                >
                  {svc.isAvailable === false ? "Mark Available" : "Mark Unavailable"}
                </button>
                <button
                  type="button"
                  className="sd-btn sd-btn-forest sd-btn-sm"
                  disabled={busyServiceId === svc.id}
                  onClick={() => void adjustStock(svc, 5)}
                >
                  +5 Stock
                </button>
                <button
                  type="button"
                  className="sd-btn sd-btn-danger sd-btn-sm"
                  disabled={busyServiceId === svc.id}
                  onClick={() => void handleDeleteItem(svc)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {/* Weekly 7-Day Operating Hours Editor */}
      <form onSubmit={handleSaveHours} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>Weekly Operating Hours</h2>
            <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
              Displayed live on your public storefront and Food & Dining Open/Closed status.
            </p>
          </div>
          <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={savingHours}>
            {savingHours ? "Saving Schedule…" : "Save 7-Day Schedule"}
          </button>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {hoursDraft.map((row, idx) => (
            <div
              key={row.dayOfWeek}
              style={{
                display: "grid",
                gridTemplateColumns: "130px 1fr 1fr 110px",
                gap: 10,
                alignItems: "center",
                padding: "8px 0",
                borderBottom: "1px solid var(--sd-border)",
              }}
            >
              <strong style={{ fontSize: 13 }}>{row.dayOfWeek}</strong>
              <input
                type="time"
                className="sd-input"
                disabled={row.isClosed}
                value={row.openTime}
                onChange={(e) =>
                  setHoursDraft((prev) =>
                    prev.map((d, i) => (i === idx ? { ...d, openTime: e.target.value } : d))
                  )
                }
              />
              <input
                type="time"
                className="sd-input"
                disabled={row.isClosed}
                value={row.closeTime}
                onChange={(e) =>
                  setHoursDraft((prev) =>
                    prev.map((d, i) => (i === idx ? { ...d, closeTime: e.target.value } : d))
                  )
                }
              />
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={row.isClosed}
                  onChange={(e) =>
                    setHoursDraft((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, isClosed: e.target.checked } : d))
                    )
                  }
                />
                Closed
              </label>
            </div>
          ))}
        </div>
      </form>
    </div>
  );
}

