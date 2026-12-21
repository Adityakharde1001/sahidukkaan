"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  createBusinessCampaign,
  getBusinessCampaigns,
  redeemOfferClaim,
  updateCampaignStatus,
} from "@/lib/api";
import type { PromotionCampaign } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";

interface MerchantPromotionsTabProps {
  businessId: string;
  businessName: string;
  token: string;
  onNotify: (msg: string) => void;
}

function campaignVariant(status: string): "verified" | "pending" | "rejected" | "info" {
  if (status === "ACTIVE" || status === "APPROVED") return "verified";
  if (status === "REJECTED") return "rejected";
  if (status === "COMPLETED") return "info";
  return "pending";
}

export default function MerchantPromotionsTab({
  businessId,
  businessName,
  token,
  onNotify,
}: MerchantPromotionsTabProps) {
  const [campaigns, setCampaigns] = useState<PromotionCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  // Campaign builder state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [offerType, setOfferType] = useState<"PERCENTAGE" | "FLAT_DISCOUNT" | "COUPON_CODE" | "COMBO_DEAL" | "SPONSORED_PROMO">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrderAmount, setMinOrderAmount] = useState("199");
  const [couponCode, setCouponCode] = useState("");
  const [targetLocality, setTargetLocality] = useState("Shrirampur");
  const [totalRedemptionLimit, setTotalRedemptionLimit] = useState("50");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [endDate, setEndDate] = useState(() => new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 16));
  const [isSponsored, setIsSponsored] = useState(false);
  const [creating, setCreating] = useState(false);

  // Store-counter coupon validator & redeemer
  const [redeemCode, setRedeemCode] = useState("");
  const [redeemAmount, setRedeemAmount] = useState("300");
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadCampaigns() {
    setLoading(true);
    setApiError(null);
    try {
      const rows = await getBusinessCampaigns(businessId, token);
      setCampaigns(rows);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load promotion campaigns.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCampaigns();
  }, [businessId, token]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const numVal = Number(discountValue);
      const isFlat = offerType === "FLAT_DISCOUNT";
      await createBusinessCampaign(
        businessId,
        {
          title: title.trim(),
          description: description.trim(),
          offerType,
          ...(isFlat
            ? { discountFlat: Number.isFinite(numVal) && numVal > 0 ? numVal : undefined }
            : { discountPercent: Number.isFinite(numVal) && numVal > 0 ? Math.min(90, Math.round(numVal)) : undefined }),
          minOrderAmount: minOrderAmount ? Number(minOrderAmount) : undefined,
          couponCode: couponCode.trim() || undefined,
          targetLocality: targetLocality.trim() || "Shrirampur",
          audience: "Local SahiDukkaan Customers",
          totalRedemptionLimit: totalRedemptionLimit ? Number.parseInt(totalRedemptionLimit, 10) : undefined,
          isSponsored,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString(),
          submitForApproval: true,
        },
        token
      );
      setTitle("");
      setDescription("");
      setCouponCode("");
      await loadCampaigns();
      onNotify("Campaign submitted for Admin approval.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create campaign.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRedeemSubmit(e: FormEvent) {
    e.preventDefault();
    if (!redeemCode.trim()) return;
    setRedeemBusy(true);
    setRedeemResult(null);
    try {
      const res = await redeemOfferClaim(
        { claimCode: redeemCode.trim(), orderAmount: Number(redeemAmount || 0) },
        token
      );
      setRedeemResult({
        ok: true,
        text: `Voucher verified & redeemed! Discount applied: ₹${Number(res.discountApplied || 0).toLocaleString("en-IN")} for ${res.user?.fullName || "customer"}.`,
      });
      setRedeemCode("");
      await loadCampaigns();
    } catch (err) {
      setRedeemResult({
        ok: false,
        text: err instanceof Error ? err.message : "Could not redeem voucher.",
      });
    } finally {
      setRedeemBusy(false);
    }
  }

  async function handleMerchantStatusChange(campaignId: string, status: "ACTIVE" | "COMPLETED") {
    try {
      await updateCampaignStatus(campaignId, { status }, token);
      await loadCampaigns();
      onNotify(`Campaign marked ${status}.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to change campaign status.");
    }
  }

  if (loading) {
    return <LoadingState title="Loading local promotion campaigns…" description="Fetching campaigns, voucher redemptions, and attributed orders." />;
  }

  if (apiError) {
    return <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void loadCampaigns()} />;
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {/* Counter / Walk-in Voucher Verifier */}
      <form onSubmit={handleRedeemSubmit} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>Verify & Redeem Customer Claim Code (In-Store)</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
            Prevent duplicate redemptions and enforce minimum bill amounts automatically before applying discounts at billing.
          </p>
        </div>
        <div className="sd-grid-3" style={{ alignItems: "end" }}>
          <div className="sd-field">
            <label htmlFor="pos-code">Customer Claim Code *</label>
            <input
              id="pos-code"
              className="sd-input"
              required
              placeholder="e.g. SD-XXXX-1234"
              value={redeemCode}
              onChange={(e) => setRedeemCode(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="pos-bill">Bill Amount (₹)</label>
            <input
              id="pos-bill"
              type="number"
              min={0}
              className="sd-input"
              value={redeemAmount}
              onChange={(e) => setRedeemAmount(e.target.value)}
            />
          </div>
          <button type="submit" className="sd-btn sd-btn-forest" disabled={redeemBusy}>
            {redeemBusy ? "Verifying…" : "Verify & Redeem Voucher"}
          </button>
        </div>
        {redeemResult && (
          <div className={`sd-state-card ${redeemResult.ok ? "is-info" : "is-error"}`} style={{ padding: "10px 14px" }}>
            <span style={{ fontSize: 13 }}>{redeemResult.text}</span>
          </div>
        )}
      </form>

      {/* Campaign Builder */}
      <form onSubmit={handleCreate} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 19 }}>Launch Promotion Campaign for {businessName}</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
            Submitted campaigns are reviewed by Platform Admin before going live on Offers & Local Discovery.
          </p>
        </div>

        <div className="sd-grid-2">
          <div className="sd-field">
            <label htmlFor="cmp-title">Campaign Title *</label>
            <input id="cmp-title" className="sd-input" required placeholder="e.g. Weekend Family Combo 20% Off" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-type">Offer Type</label>
            <select id="cmp-type" className="sd-select" value={offerType} onChange={(e) => setOfferType(e.target.value as typeof offerType)}>
              <option value="PERCENTAGE">Percentage Discount (%)</option>
              <option value="FLAT_DISCOUNT">Flat Rupee Discount (₹)</option>
              <option value="COUPON_CODE">Special Coupon Code</option>
              <option value="COMBO_DEAL">Meal / Product Combo Offer</option>
              <option value="SPONSORED_PROMO">Sponsored Featured Placement</option>
            </select>
          </div>
        </div>

        <div className="sd-grid-4">
          <div className="sd-field">
            <label htmlFor="cmp-val">{offerType === "FLAT_DISCOUNT" ? "Discount (₹)" : "Discount (%)"}</label>
            <input id="cmp-val" type="number" min={1} className="sd-input" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-min">Min Order (₹)</label>
            <input id="cmp-min" type="number" min={0} className="sd-input" value={minOrderAmount} onChange={(e) => setMinOrderAmount(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-code">Promo Code (optional)</label>
            <input id="cmp-code" className="sd-input" placeholder="e.g. SHRIRAM20" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-limit">Redemption Cap</label>
            <input id="cmp-limit" type="number" min={1} className="sd-input" value={totalRedemptionLimit} onChange={(e) => setTotalRedemptionLimit(e.target.value)} />
          </div>
        </div>

        <div className="sd-grid-3">
          <div className="sd-field">
            <label htmlFor="cmp-loc">Target Locality</label>
            <input id="cmp-loc" className="sd-input" value={targetLocality} onChange={(e) => setTargetLocality(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-start">Starts At</label>
            <input id="cmp-start" type="datetime-local" className="sd-input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="sd-field">
            <label htmlFor="cmp-end">Ends At</label>
            <input id="cmp-end" type="datetime-local" className="sd-input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>

        <div className="sd-field">
          <label htmlFor="cmp-desc">Offer Description & Terms *</label>
          <textarea id="cmp-desc" className="sd-textarea" required placeholder="Clear customer terms, applicable items, valid timings..." value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <label style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={isSponsored} onChange={(e) => setIsSponsored(e.target.checked)} />
            Label as Sponsored Promotion in local offers feed
          </label>
          <button type="submit" className="sd-btn sd-btn-lime" disabled={creating}>
            {creating ? "Submitting…" : "Submit Campaign for Approval"}
          </button>
        </div>
      </form>

      {/* Merchant Campaigns List & True Performance */}
      <section style={{ display: "grid", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Your Campaigns ({campaigns.length})</h2>
        {campaigns.length === 0 ? (
          <EmptyState
            title="No campaigns launched yet"
            description="Launch your first discount or coupon offer above to attract nearby shoppers in Shrirampur."
          />
        ) : (
          campaigns.map((cmp) => (
            <div key={cmp.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <strong>{cmp.title}</strong>
                    <StatusBadge variant={campaignVariant(cmp.status)}>{cmp.status}</StatusBadge>
                    {cmp.isSponsored && <StatusBadge variant="info">SPONSORED</StatusBadge>}
                    {cmp.couponCode && <span className="sd-badge sd-badge-neutral sd-mono">{cmp.couponCode}</span>}
                  </div>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>{cmp.description}</p>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  {cmp.status === "APPROVED" && (
                    <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => void handleMerchantStatusChange(cmp.id, "ACTIVE")}>
                      Activate Now
                    </button>
                  )}
                  {(cmp.status === "ACTIVE" || cmp.status === "APPROVED") && (
                    <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => void handleMerchantStatusChange(cmp.id, "COMPLETED")}>
                      End Campaign
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13, paddingTop: 8, borderTop: "1px solid var(--sd-border)" }}>
                <span><strong>Claims:</strong> {cmp._count?.claims || 0}</span>
                <span><strong>Verified Redemptions:</strong> {cmp._count?.redemptions || 0}</span>
                <span><strong>Attributed Orders:</strong> {cmp.attributedOrdersCount || 0}</span>
                <span><strong>Attributed Revenue:</strong> ₹{Number(cmp.attributedOrdersRevenue || 0).toLocaleString("en-IN")}</span>
                <span style={{ color: "var(--sd-muted)" }}>
                  Ends: {new Date(cmp.endDate).toLocaleDateString()}
                </span>
              </div>
              {cmp.reviewerNotes && (
                <div style={{ fontSize: 12, color: "var(--sd-olive-deep)" }}>
                  Admin Review Note: {cmp.reviewerNotes}
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}

