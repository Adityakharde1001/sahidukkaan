"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  claimOffer,
  getMyBusinesses,
  getMyOfferClaims,
  getPublicOffers,
} from "@/lib/api";
import { getStoredAuth, type AuthUser } from "@/lib/auth";
import type { Business, CouponClaim, PromotionCampaign } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import MerchantPromotionsTab from "@/components/merchant/MerchantPromotionsTab";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { Tabs } from "@/components/ui/WorkspaceControls";

export default function OffersPromotionsPage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"feed" | "wallet" | "merchant">("feed");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [offers, setOffers] = useState<PromotionCampaign[]>([]);
  const [myClaims, setMyClaims] = useState<CouponClaim[]>([]);
  const [ownedBusinesses, setOwnedBusinesses] = useState<Business[]>([]);
  const [selectedBizId, setSelectedBizId] = useState("");
  const [search, setSearch] = useState("");
  const [locality, setLocality] = useState("");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadOffersAndWallet(authToken: string | null) {
    setLoading(true);
    setApiError(null);
    try {
      const [publicList, walletList, myBizList] = await Promise.all([
        getPublicOffers({ search: search || undefined, locality: locality || undefined }),
        authToken ? getMyOfferClaims(authToken).catch(() => []) : Promise.resolve([]),
        authToken ? getMyBusinesses(authToken).catch(() => []) : Promise.resolve([]),
      ]);
      setOffers(publicList);
      setMyClaims(walletList);
      setOwnedBusinesses(myBizList);
      if (myBizList[0] && !selectedBizId) setSelectedBizId(myBizList[0].id);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Could not load local promotions.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMounted(true);
    const auth = getStoredAuth();
    setToken(auth.token);
    setUser(auth.user);
    void loadOffersAndWallet(auth.token);
  }, []);

  async function handleClaim(campaignId: string) {
    if (!token) {
      setNotice({ ok: false, text: "Please log in first to claim offers into your Coupon Wallet." });
      return;
    }
    setClaimingId(campaignId);
    setNotice(null);
    try {
      const claim = await claimOffer(campaignId, token);
      setNotice({
        ok: true,
        text: `Offer claimed! Your unique voucher code: ${claim.claimCode}. Saved in My Wallet.`,
      });
      await loadOffersAndWallet(token);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Could not claim this offer.",
      });
    } finally {
      setClaimingId(null);
    }
  }

  const claimedCampaignIds = new Set(myClaims.map((c) => c.campaignId));
  const selectedBiz = ownedBusinesses.find((b) => b.id === selectedBizId) || ownedBusinesses[0] || null;

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Offers &amp; Coupons</h1>
            <p>Discover local deals, save coupons, and redeem in-store or at checkout.</p>
          </div>
        </header>

        {notice && (
          <div className={`sd-state-card ${notice.ok ? "is-info" : "is-error"}`} role="status" style={{ padding: "10px 14px", marginBottom: 16 }}>
            <strong style={{ fontSize: 13 }}>{notice.text}</strong>
          </div>
        )}

        <div style={{ marginBottom: 18 }}>
          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as "feed" | "wallet" | "merchant")}
            ariaLabel="Offers sections"
            items={[
              { id: "feed", label: "Local Offers", count: offers.length },
              { id: "wallet", label: "My Coupons", count: myClaims.length },
              { id: "merchant", label: "Create Campaign" },
            ]}
          />
        </div>

        {/* LOCAL OFFERS FEED */}
        {activeTab === "feed" && (
          <div style={{ display: "grid", gap: 16 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadOffersAndWallet(token);
              }}
              style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
            >
              <input
                className="sd-input"
                style={{ flex: 2, minWidth: 200 }}
                placeholder="Search offers, restaurants, shops…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <input
                className="sd-input"
                style={{ flex: 1, minWidth: 150 }}
                placeholder="City / locality"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
              />
              <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm">
                Filter
              </button>
            </form>

            {loading ? (
              <LoadingState title="Loading local offers…" />
            ) : apiError ? (
              <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void loadOffersAndWallet(token)} />
            ) : offers.length === 0 ? (
              <EmptyState
                title="No active local offers right now"
                description="Merchants can submit promotions for approval under Create Campaign."
                actions={
                  <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => setActiveTab("merchant")}>
                    Create Promotion
                  </button>
                }
              />
            ) : (
              <div className="sd-grid-3">
                {offers.map((cmp) => {
                  const alreadyClaimed = claimedCampaignIds.has(cmp.id);
                  const savingsLabel = cmp.discountPercent
                    ? `${cmp.discountPercent}% OFF`
                    : cmp.discountFlat
                      ? `₹${Number(cmp.discountFlat).toLocaleString("en-IN")} OFF`
                      : cmp.offerType.replace(/_/g, " ");

                  return (
                    <article key={cmp.id} className="sd-card" style={{ padding: 20, display: "grid", gap: 10, alignContent: "space-between" }}>
                      <div style={{ display: "grid", gap: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span className="sd-badge sd-badge-forest">{savingsLabel}</span>
                          {cmp.isSponsored && <StatusBadge variant="info">Sponsored</StatusBadge>}
                        </div>

                        <h2 style={{ margin: 0, fontSize: 18 }}>{cmp.title}</h2>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--sd-olive-deep)" }}>
                          {cmp.business?.name} · {cmp.targetLocality}
                        </div>
                        <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)", lineHeight: 1.5 }}>
                          {cmp.description}
                        </p>

                        <div style={{ fontSize: 12, color: "var(--sd-muted)", display: "grid", gap: 3 }}>
                          {cmp.minOrderAmount != null && Number(cmp.minOrderAmount) > 0 && (
                            <span>Min. order: ₹{Number(cmp.minOrderAmount).toLocaleString("en-IN")}</span>
                          )}
                          <span>Valid till {new Date(cmp.endDate).toLocaleDateString()}</span>
                          {cmp.terms && <span>Terms: {cmp.terms}</span>}
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 8, justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTop: "1px solid var(--sd-border)" }}>
                        <Link href={`/business/${cmp.businessId}`} className="sd-btn sd-btn-secondary sd-btn-sm">
                          View Store
                        </Link>
                        {alreadyClaimed ? (
                          <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setActiveTab("wallet")}>
                            ✓ In Your Wallet
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="sd-btn sd-btn-lime sd-btn-sm"
                            disabled={claimingId === cmp.id}
                            onClick={() => void handleClaim(cmp.id)}
                          >
                            {claimingId === cmp.id ? "Claiming…" : "Claim Offer"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MY COUPON WALLET */}
        {activeTab === "wallet" && (
          <div style={{ display: "grid", gap: 14 }}>
            {!user || !token ? (
              <EmptyState
                title="Sign in to view your claimed coupons"
                description="Your claimed offer vouchers and redemption history sync securely to your SahiDukkaan account."
                actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>}
              />
            ) : myClaims.length === 0 ? (
              <EmptyState
                title="Your coupon wallet is empty"
                description="Browse active local offers and click 'Claim Offer' to generate your unique voucher code."
                actions={<button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => setActiveTab("feed")}>Browse Offers</button>}
              />
            ) : (
              myClaims.map((cl) => (
                <div key={cl.id} className="sd-card" style={{ padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <strong>{cl.campaign.title}</strong>
                      <StatusBadge variant={cl.isRedeemed ? "neutral" : "verified"}>
                        {cl.isRedeemed ? "REDEEMED" : "READY TO USE"}
                      </StatusBadge>
                    </div>
                    <div style={{ fontSize: 13, color: "var(--sd-muted)", marginTop: 4 }}>
                      {cl.campaign.business?.name} · Valid till {new Date(cl.campaign.endDate).toLocaleDateString()}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="sd-badge sd-badge-lime sd-mono" style={{ fontSize: 14, padding: "6px 12px" }}>
                      {cl.claimCode}
                    </span>
                    {!cl.isRedeemed && (
                      <Link href={`/business/${cl.campaign.businessId}`} className="sd-btn sd-btn-forest sd-btn-sm">
                        Order / Use Now →
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* MERCHANT CAMPAIGN BUILDER */}
        {activeTab === "merchant" && (
          <div style={{ display: "grid", gap: 16 }}>
            {!user || !token ? (
              <EmptyState
                title="Sign in with your merchant account"
                description="Create offers, redeem customer vouchers in-store, and view real order attribution for your verified business."
                actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>}
              />
            ) : ownedBusinesses.length === 0 ? (
              <EmptyState
                title="List your business first to run promotions"
                description="Promotions must be linked to one canonical SahiDukkaan business profile."
                actions={<Link href="/business/new" className="sd-btn sd-btn-lime sd-btn-sm">+ List a Business</Link>}
              />
            ) : selectedBiz ? (
              <>
                {ownedBusinesses.length > 1 && (
                  <div className="sd-card" style={{ padding: "12px 16px", display: "flex", gap: 10, alignItems: "center" }}>
                    <strong style={{ fontSize: 13 }}>Campaign Business:</strong>
                    <select className="sd-select" style={{ width: "auto" }} value={selectedBiz.id} onChange={(e) => setSelectedBizId(e.target.value)}>
                      {ownedBusinesses.map((b) => (
                        <option key={b.id} value={b.id}>{b.name} ({b.verificationStatus})</option>
                      ))}
                    </select>
                  </div>
                )}
                <MerchantPromotionsTab
                  businessId={selectedBiz.id}
                  businessName={selectedBiz.name}
                  token={token}
                  onNotify={(msg) => setNotice({ ok: true, text: msg })}
                />
              </>
            ) : null}
          </div>
        )}
      </div>
    </main>
  );
}
