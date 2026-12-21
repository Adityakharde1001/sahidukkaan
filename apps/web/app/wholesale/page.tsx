"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  createWholesaleProduct,
  createWholesaleRfq,
  decideWholesaleRfq,
  getMyBusinesses,
  getMyWholesaleOrders,
  getMyWholesaleRfqs,
  getVerifiedSuppliers,
  getWholesaleProducts,
  negotiateWholesaleRfq,
  onboardSupplier,
  raiseTradeDispute,
  updateWholesaleOrderStatus,
} from "@/lib/api";
import { getStoredAuth, type AuthUser } from "@/lib/auth";
import type {
  Business,
  QuotationRequest,
  SupplierProfile,
  WholesaleOrder,
  WholesaleProduct,
} from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { Tabs } from "@/components/ui/WorkspaceControls";

type B2BTab = "discover" | "rfqs" | "orders" | "supplier";

function rfqBadgeVariant(status: string): "verified" | "pending" | "rejected" | "info" {
  if (status === "ACCEPTED") return "verified";
  if (status === "DECLINED" || status === "EXPIRED") return "rejected";
  if (status === "RESPONDED" || status === "NEGOTIATING") return "info";
  return "pending";
}

export default function WholesaleB2BPage() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<B2BTab>("discover");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [products, setProducts] = useState<WholesaleProduct[]>([]);
  const [myBusinesses, setMyBusinesses] = useState<Business[]>([]);
  const [rfqsBuyer, setRfqsBuyer] = useState<QuotationRequest[]>([]);
  const [rfqsSupplier, setRfqsSupplier] = useState<QuotationRequest[]>([]);
  const [ordersBuyer, setOrdersBuyer] = useState<WholesaleOrder[]>([]);
  const [ordersSupplier, setOrdersSupplier] = useState<WholesaleOrder[]>([]);

  const [searchFilter, setSearchFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Selected SKU for RFQ modal/card
  const [rfqTargetProduct, setRfqTargetProduct] = useState<WholesaleProduct | null>(null);
  const [rfqQty, setRfqQty] = useState("10");
  const [rfqPrice, setRfqPrice] = useState("");
  const [rfqAddress, setRfqAddress] = useState("");
  const [rfqMsg, setRfqMsg] = useState("");
  const [submittingRfq, setSubmittingRfq] = useState(false);

  // Negotiation draft map
  const [negMessages, setNegMessages] = useState<Record<string, string>>({});
  const [negPrices, setNegPrices] = useState<Record<string, string>>({});

  // Supplier onboarding form
  const [onboardBizId, setOnboardBizId] = useState("");
  const [onboardGst, setOnboardGst] = useState("");
  const [onboardCoverage, setOnboardCoverage] = useState("Shrirampur, Rahata & Sangamner");
  const [onboardTerms, setOnboardTerms] = useState("Net 7 Days / Bank Transfer / UPI");
  const [onboardMinVal, setOnboardMinVal] = useState("2500");
  const [onboardingBusy, setOnboardingBusy] = useState(false);

  // Add Wholesale SKU form
  const [skuBizId, setSkuBizId] = useState("");
  const [skuName, setSkuName] = useState("");
  const [skuCode, setSkuCode] = useState("");
  const [skuBrand, setSkuBrand] = useState("");
  const [skuCategory, setSkuCategory] = useState("Grains & Staples");
  const [skuUnit, setSkuUnit] = useState("Bag / Carton");
  const [skuPack, setSkuPack] = useState("25 Kg");
  const [skuPrice, setSkuPrice] = useState("");
  const [skuMoq, setSkuMoq] = useState("10");
  const [skuGst, setSkuGst] = useState("5");
  const [savingSku, setSavingSku] = useState(false);

  // Dispute form state
  const [disputeOrder, setDisputeOrder] = useState<WholesaleOrder | null>(null);
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeDetails, setDisputeDetails] = useState("");

  async function loadAllB2B(authToken: string | null, q = searchFilter) {
    setLoading(true);
    setApiError(null);
    try {
      const [supList, prodList, bizList, rfqData, ordData] = await Promise.all([
        getVerifiedSuppliers({ search: q || undefined }),
        getWholesaleProducts({ search: q || undefined }),
        authToken ? getMyBusinesses(authToken).catch(() => []) : Promise.resolve([]),
        authToken ? getMyWholesaleRfqs(authToken).catch(() => ({ asBuyer: [], asSupplier: [] })) : Promise.resolve({ asBuyer: [], asSupplier: [] }),
        authToken ? getMyWholesaleOrders(authToken).catch(() => ({ asBuyer: [], asSupplier: [] })) : Promise.resolve({ asBuyer: [], asSupplier: [] }),
      ]);
      setSuppliers(supList);
      setProducts(prodList);
      setMyBusinesses(bizList);
      if (bizList[0]) {
        if (!onboardBizId) setOnboardBizId(bizList[0].id);
        if (!skuBizId) setSkuBizId(bizList[0].id);
      }
      setRfqsBuyer(rfqData.asBuyer);
      setRfqsSupplier(rfqData.asSupplier);
      setOrdersBuyer(ordData.asBuyer);
      setOrdersSupplier(ordData.asSupplier);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load wholesale marketplace.",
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
    void loadAllB2B(auth.token, "");
  }, []);

  async function handleOnboardSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !onboardBizId) return;
    setOnboardingBusy(true);
    setNotice(null);
    try {
      await onboardSupplier(
        {
          businessId: onboardBizId,
          gstNumber: onboardGst.trim() || undefined,
          deliveryCoverage: onboardCoverage.trim(),
          tradeTerms: onboardTerms.trim(),
          minOrderValue: onboardMinVal ? Number(onboardMinVal) : undefined,
        },
        token
      );
      setNotice({ ok: true, text: "Supplier profile submitted! An Admin approves supplier verification before listings go public." });
      await loadAllB2B(token);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to submit supplier onboarding." });
    } finally {
      setOnboardingBusy(false);
    }
  }

  async function handleCreateSku(e: FormEvent) {
    e.preventDefault();
    if (!token || !skuBizId) return;
    setSavingSku(true);
    setNotice(null);
    try {
      await createWholesaleProduct(
        {
          businessId: skuBizId,
          name: skuName.trim(),
          sku: skuCode.trim(),
          brand: skuBrand.trim() || undefined,
          categoryName: skuCategory.trim(),
          unit: skuUnit.trim(),
          packSize: skuPack.trim(),
          wholesalePrice: Number(skuPrice),
          moq: Math.max(1, Number.parseInt(skuMoq, 10) || 1),
          gstRatePercent: Number.parseInt(skuGst, 10) || 5,
        },
        token
      );
      setSkuName("");
      setSkuCode("");
      setSkuPrice("");
      setNotice({ ok: true, text: "Wholesale SKU saved to PostgreSQL catalogue." });
      await loadAllB2B(token);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to add wholesale SKU." });
    } finally {
      setSavingSku(false);
    }
  }

  async function handleCreateRfq(e: FormEvent) {
    e.preventDefault();
    if (!token || !rfqTargetProduct) return;
    setSubmittingRfq(true);
    setNotice(null);
    try {
      await createWholesaleRfq(
        {
          productId: rfqTargetProduct.id,
          requestedQty: Math.max(1, Number.parseInt(rfqQty, 10) || 1),
          targetUnitPrice: rfqPrice ? Number(rfqPrice) : undefined,
          deliveryAddress: rfqAddress.trim() || undefined,
          message: rfqMsg.trim() || `Requesting quote for ${rfqQty} units.`,
        },
        token
      );
      setRfqTargetProduct(null);
      setRfqMsg("");
      setNotice({ ok: true, text: "Quotation request submitted to supplier!" });
      setActiveTab("rfqs");
      await loadAllB2B(token);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Could not submit RFQ." });
    } finally {
      setSubmittingRfq(false);
    }
  }

  async function handleNegotiate(rfqId: string) {
    if (!token) return;
    const message = (negMessages[rfqId] || "").trim();
    if (!message) return;
    setBusyId(rfqId);
    try {
      const priceStr = negPrices[rfqId];
      await negotiateWholesaleRfq(
        rfqId,
        {
          message,
          proposedUnitPrice: priceStr ? Number(priceStr) : undefined,
        },
        token
      );
      setNegMessages((p) => ({ ...p, [rfqId]: "" }));
      await loadAllB2B(token);
      setNotice({ ok: true, text: "Counteroffer sent to quotation thread." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to negotiate quote." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRfqDecision(rfqId: string, decision: "ACCEPT" | "DECLINE") {
    if (!token) return;
    setBusyId(rfqId);
    try {
      const res = await decideWholesaleRfq(rfqId, { decision }, token);
      await loadAllB2B(token);
      if (decision === "ACCEPT" && res.order) {
        setActiveTab("orders");
        setNotice({
          ok: true,
          text: `Purchase Order #${res.order.poNumber} confirmed & GST Invoice #${res.order.invoice?.invoiceNumber} generated!`,
        });
      } else {
        setNotice({ ok: true, text: "Quotation declined." });
      }
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to process RFQ decision." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRaiseDispute(e: FormEvent) {
    e.preventDefault();
    if (!token || !disputeOrder) return;
    setBusyId(disputeOrder.id);
    try {
      await raiseTradeDispute(
        {
          targetType: "WHOLESALE_ORDER",
          wholesaleOrderId: disputeOrder.id,
          reason: disputeReason.trim(),
          details: disputeDetails.trim(),
        },
        token
      );
      setDisputeOrder(null);
      setDisputeReason("");
      setDisputeDetails("");
      setNotice({ ok: true, text: "Trade dispute submitted for Admin resolution." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to raise dispute." });
    } finally {
      setBusyId(null);
    }
  }

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Wholesale B2B</h1>
            <p>Bulk supplier catalogues, quotation requests, purchase orders, and GST invoices.</p>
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
            onChange={(id) => setActiveTab(id as B2BTab)}
            ariaLabel="B2B Wholesale workspace tabs"
            items={[
              { id: "discover", label: "Wholesale SKUs", count: products.length },
              { id: "rfqs", label: "Quotations", count: rfqsBuyer.length + rfqsSupplier.length },
              { id: "orders", label: "Orders & Invoices", count: ordersBuyer.length + ordersSupplier.length },
              { id: "supplier", label: "Supplier Portal" },
            ]}
          />
        </div>

        {/* DISCOVER SUPPLIERS & SKUS */}
        {activeTab === "discover" && (
          <div style={{ display: "grid", gap: 22 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadAllB2B(token, searchFilter);
              }}
              className="sd-card"
              style={{ padding: 16, display: "flex", gap: 10, flexWrap: "wrap" }}
            >
              <input
                className="sd-input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Search wholesale products, SKUs, brands, or suppliers..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
              />
              <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm">Search B2B Directory</button>
            </form>

            {loading ? (
              <LoadingState title="Loading wholesale suppliers & SKUs…" />
            ) : apiError ? (
              <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void loadAllB2B(token)} />
            ) : (
              <>
                <section style={{ display: "grid", gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Verified Wholesale SKUs ({products.length})</h2>
                  {products.length === 0 ? (
                    <EmptyState
                      title="No verified wholesale SKUs listed yet"
                      description="Register a verified business in the 'Supplier Portal' tab and have Admin verify it."
                      actions={
                        <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => setActiveTab("supplier")}>
                          Become a Supplier / Add SKU
                        </button>
                      }
                    />
                  ) : (
                    <div className="sd-grid-3">
                      {products.map((prod) => (
                        <article key={prod.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                            <div>
                              <span className="sd-badge sd-badge-neutral sd-mono" style={{ marginBottom: 6 }}>{prod.sku}</span>
                              <h3 style={{ margin: 0, fontSize: 17 }}>{prod.name}</h3>
                              <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>
                                {prod.brand ? `${prod.brand} · ` : ""}{prod.packSize} · GST {prod.gstRatePercent}%
                              </div>
                            </div>
                            <strong className="sd-tabular" style={{ fontSize: 18, color: "var(--sd-olive-deep)" }}>
                              ₹{Number(prod.wholesalePrice).toLocaleString("en-IN")}
                              <small style={{ display: "block", fontWeight: 500, fontSize: 11, color: "var(--sd-muted)" }}>per {prod.unit}</small>
                            </strong>
                          </div>

                          <div style={{ fontSize: 12, display: "grid", gap: 3 }}>
                            <span><strong>Supplier:</strong> {prod.business?.name} ({prod.business?.city})</span>
                            <span><strong>MOQ:</strong> {prod.moq} {prod.unit}</span>
                            <span><strong>Stock:</strong> {prod.stockStatus}</span>
                          </div>

                          <button
                            type="button"
                            className="sd-btn sd-btn-lime sd-btn-sm"
                            onClick={() => {
                              setRfqTargetProduct(prod);
                              setRfqQty(String(prod.moq));
                              setRfqPrice(String(prod.wholesalePrice));
                            }}
                          >
                            Request Quotation (RFQ)
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section style={{ display: "grid", gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Verified Wholesalers ({suppliers.length})</h2>
                  {suppliers.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)" }}>
                      No admin-verified supplier profiles found yet.
                    </p>
                  ) : (
                    <div className="sd-grid-3">
                      {suppliers.map((sup) => (
                        <div key={sup.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 8 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <strong>{sup.business.name}</strong>
                            <StatusBadge variant="verified">Verified Supplier</StatusBadge>
                          </div>
                          <div style={{ fontSize: 13, color: "var(--sd-muted)" }}>
                            {sup.business.area}, {sup.business.city} · {sup.business._count?.wholesaleProducts || 0} SKUs
                          </div>
                          <div style={{ fontSize: 12 }}>
                            <strong>Coverage:</strong> {sup.deliveryCoverage}<br />
                            <strong>Terms:</strong> {sup.tradeTerms}
                            {sup.gstNumber && <><br /><strong>GSTIN:</strong> <span className="sd-mono">{sup.gstNumber}</span></>}
                          </div>
                          <Link href={`/business/${sup.businessId}`} className="sd-btn sd-btn-secondary sd-btn-sm" style={{ width: "fit-content" }}>
                            View Business Profile
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}

        {/* QUOTATIONS & NEGOTIATION */}
        {activeTab === "rfqs" && (
          <div style={{ display: "grid", gap: 22 }}>
            {!user || !token ? (
              <EmptyState title="Sign in to view B2B Quotations" description="Retailer buyers and Suppliers negotiate quotations and generate GST Purchase Orders here." actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>} />
            ) : (
              <>
                <section style={{ display: "grid", gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>As Retailer Buyer — My RFQs ({rfqsBuyer.length})</h2>
                  {rfqsBuyer.length === 0 ? (
                    <EmptyState title="No buyer RFQs yet" description="Select a SKU in Wholesale SKUs & Suppliers to request bulk pricing." />
                  ) : (
                    rfqsBuyer.map((rfq) => (
                      <div key={rfq.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong className="sd-mono">{rfq.rfqNumber}</strong> — <strong>{rfq.product.name}</strong> ({rfq.requestedQty} {rfq.product.unit})
                            <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>Supplier: {rfq.supplier?.name}</div>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <StatusBadge variant={rfqBadgeVariant(rfq.status)}>{rfq.status}</StatusBadge>
                            <strong className="sd-tabular">
                              Quoted: ₹{Number(rfq.quotedUnitPrice ?? rfq.product.wholesalePrice).toLocaleString("en-IN")}/unit
                            </strong>
                          </div>
                        </div>

                        <div style={{ background: "var(--sd-bg)", padding: 12, borderRadius: 10, display: "grid", gap: 6, fontSize: 13 }}>
                          {rfq.messages.map((m) => (
                            <div key={m.id}>
                              <strong>{m.senderRole === "SUPPLIER" ? "Supplier" : "You"}:</strong> {m.message}
                              {m.proposedUnitPrice && <span style={{ marginLeft: 8, color: "var(--sd-olive-deep)", fontWeight: 700 }}>(₹{Number(m.proposedUnitPrice)}/unit)</span>}
                            </div>
                          ))}
                        </div>

                        {rfq.status !== "ACCEPTED" && rfq.status !== "DECLINED" && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <input
                              className="sd-input"
                              style={{ flex: 2, minWidth: 200 }}
                              placeholder="Counteroffer message..."
                              value={negMessages[rfq.id] || ""}
                              onChange={(e) => setNegMessages((p) => ({ ...p, [rfq.id]: e.target.value }))}
                            />
                            <input
                              type="number"
                              className="sd-input"
                              style={{ width: 130 }}
                              placeholder="Target ₹/unit"
                              value={negPrices[rfq.id] || ""}
                              onChange={(e) => setNegPrices((p) => ({ ...p, [rfq.id]: e.target.value }))}
                            />
                            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" disabled={busyId === rfq.id} onClick={() => void handleNegotiate(rfq.id)}>
                              Counteroffer
                            </button>
                            <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" disabled={busyId === rfq.id} onClick={() => void handleRfqDecision(rfq.id, "ACCEPT")}>
                              Accept & Generate PO
                            </button>
                            <button type="button" className="sd-btn sd-btn-danger sd-btn-sm" disabled={busyId === rfq.id} onClick={() => void handleRfqDecision(rfq.id, "DECLINE")}>
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </section>

                {rfqsSupplier.length > 0 && (
                  <section style={{ display: "grid", gap: 12 }}>
                    <h2 style={{ margin: 0, fontSize: 18 }}>As Supplier — Incoming Buyer RFQs ({rfqsSupplier.length})</h2>
                    {rfqsSupplier.map((rfq) => (
                      <div key={rfq.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong className="sd-mono">{rfq.rfqNumber}</strong> — <strong>{rfq.product.name}</strong> ({rfq.requestedQty} units)
                            <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>Buyer: {rfq.buyer?.fullName} ({rfq.buyer?.email})</div>
                          </div>
                          <StatusBadge variant={rfqBadgeVariant(rfq.status)}>{rfq.status}</StatusBadge>
                        </div>
                        <div style={{ background: "var(--sd-bg)", padding: 12, borderRadius: 10, display: "grid", gap: 6, fontSize: 13 }}>
                          {rfq.messages.map((m) => (
                            <div key={m.id}>
                              <strong>{m.senderRole === "SUPPLIER" ? "You (Supplier)" : "Buyer"}:</strong> {m.message}
                              {m.proposedUnitPrice && <span style={{ marginLeft: 8, color: "var(--sd-olive-deep)", fontWeight: 700 }}>(₹{Number(m.proposedUnitPrice)}/unit)</span>}
                            </div>
                          ))}
                        </div>
                        {rfq.status !== "ACCEPTED" && rfq.status !== "DECLINED" && (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <input
                              className="sd-input"
                              style={{ flex: 2, minWidth: 200 }}
                              placeholder="Response / delivery SLA..."
                              value={negMessages[rfq.id] || ""}
                              onChange={(e) => setNegMessages((p) => ({ ...p, [rfq.id]: e.target.value }))}
                            />
                            <input
                              type="number"
                              className="sd-input"
                              style={{ width: 130 }}
                              placeholder="Quote ₹/unit"
                              value={negPrices[rfq.id] || ""}
                              onChange={(e) => setNegPrices((p) => ({ ...p, [rfq.id]: e.target.value }))}
                            />
                            <button type="button" className="sd-btn sd-btn-forest sd-btn-sm" disabled={busyId === rfq.id} onClick={() => void handleNegotiate(rfq.id)}>
                              Send Quote
                            </button>
                            <button type="button" className="sd-btn sd-btn-danger sd-btn-sm" disabled={busyId === rfq.id} onClick={() => void handleRfqDecision(rfq.id, "DECLINE")}>
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* PURCHASE ORDERS & GST INVOICES */}
        {activeTab === "orders" && (
          <div style={{ display: "grid", gap: 22 }}>
            {!user || !token ? (
              <EmptyState title="Sign in to view B2B Purchase Orders & Invoices" description="Access generated GST invoices, trade terms, dispatch milestones, and reconciliation." actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>} />
            ) : (
              <>
                <section style={{ display: "grid", gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Buyer Purchase Orders ({ordersBuyer.length})</h2>
                  {ordersBuyer.length === 0 ? (
                    <EmptyState title="No buyer purchase orders yet" description="Accept a supplier quotation in the Quotations tab to convert an RFQ into a confirmed Purchase Order & GST Invoice." />
                  ) : (
                    ordersBuyer.map((po) => (
                      <div key={po.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong className="sd-mono">{po.poNumber}</strong> · {po.itemName} (Qty {po.quantity})
                            <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>Supplier: {po.supplier?.name} · Terms: {po.tradeTerms}</div>
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                            <StatusBadge variant={po.status === "DELIVERED" ? "verified" : "info"}>{po.status}</StatusBadge>
                            <StatusBadge variant={po.paymentReconciled ? "verified" : "pending"}>
                              {po.paymentReconciled ? "Reconciled" : "Payment Pending"}
                            </StatusBadge>
                          </div>
                        </div>
                        <div style={{ fontSize: 13, display: "flex", gap: 18, flexWrap: "wrap" }}>
                          <span>Taxable: ₹{Number(po.subtotal).toLocaleString("en-IN")}</span>
                          <span>GST: ₹{Number(po.gstAmount).toLocaleString("en-IN")}</span>
                          <strong>Grand Total: ₹{Number(po.totalAmount).toLocaleString("en-IN")}</strong>
                          {po.invoice && <span className="sd-mono">Invoice: {po.invoice.invoiceNumber}</span>}
                        </div>
                        <div>
                          <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setDisputeOrder(po)}>
                            Raise Trade Dispute
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </section>

                {ordersSupplier.length > 0 && (
                  <section style={{ display: "grid", gap: 12 }}>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Supplier Fulfilment Orders ({ordersSupplier.length})</h2>
                    {ordersSupplier.map((po) => (
                      <div key={po.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                          <div>
                            <strong className="sd-mono">{po.poNumber}</strong> · {po.itemName} (Qty {po.quantity})
                            <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>Buyer: {po.buyer?.fullName} · ₹{Number(po.totalAmount).toLocaleString("en-IN")}</div>
                          </div>
                          <StatusBadge variant={po.status === "DELIVERED" ? "verified" : "info"}>{po.status}</StatusBadge>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {po.status === "CONFIRMED" && (
                            <button type="button" className="sd-btn sd-btn-forest sd-btn-sm" onClick={async () => {
                              await updateWholesaleOrderStatus(po.id, { status: "DISPATCHED" }, token);
                              await loadAllB2B(token);
                            }}>
                              Mark Dispatched
                            </button>
                          )}
                          {po.status === "DISPATCHED" && (
                            <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={async () => {
                              await updateWholesaleOrderStatus(po.id, { status: "DELIVERED" }, token);
                              await loadAllB2B(token);
                            }}>
                              Mark Delivered
                            </button>
                          )}
                          {!po.paymentReconciled && (
                            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={async () => {
                              await updateWholesaleOrderStatus(po.id, { paymentReconciled: true }, token);
                              await loadAllB2B(token);
                            }}>
                              ✓ Reconcile Invoice Paid
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* SUPPLIER ONBOARDING & ADD SKU */}
        {activeTab === "supplier" && (
          <div style={{ display: "grid", gap: 22 }}>
            {!user || !token ? (
              <EmptyState title="Sign in with your business account" description="Link one existing SahiDukkaan business identity to operate wholesale catalogues without creating duplicate accounts." actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>} />
            ) : myBusinesses.length === 0 ? (
              <EmptyState title="List a business first" description="Register your business once, then link your canonical Business ID to Supplier Operations." actions={<Link href="/business/new" className="sd-btn sd-btn-lime sd-btn-sm">+ List Business</Link>} />
            ) : (
              <>
                <form onSubmit={handleOnboardSubmit} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 19 }}>Link Canonical Business as Wholesale Supplier</h2>
                  <div className="sd-grid-2">
                    <div className="sd-field">
                      <label htmlFor="sup-biz">Select Business *</label>
                      <select id="sup-biz" className="sd-select" value={onboardBizId} onChange={(e) => setOnboardBizId(e.target.value)}>
                        {myBusinesses.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.verificationStatus})</option>)}
                      </select>
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sup-gst">GSTIN Number</label>
                      <input id="sup-gst" className="sd-input" placeholder="e.g. 27AABCS1234F1Z2" value={onboardGst} onChange={(e) => setOnboardGst(e.target.value)} />
                    </div>
                  </div>
                  <div className="sd-grid-3">
                    <div className="sd-field">
                      <label htmlFor="sup-cov">Delivery Coverage</label>
                      <input id="sup-cov" className="sd-input" required value={onboardCoverage} onChange={(e) => setOnboardCoverage(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sup-terms">Trade Terms</label>
                      <input id="sup-terms" className="sd-input" required value={onboardTerms} onChange={(e) => setOnboardTerms(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sup-mov">Min. Order Value (₹)</label>
                      <input id="sup-mov" type="number" className="sd-input" value={onboardMinVal} onChange={(e) => setOnboardMinVal(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="sd-btn sd-btn-forest" style={{ width: "fit-content" }} disabled={onboardingBusy}>
                    {onboardingBusy ? "Saving…" : "Activate / Submit Supplier Profile"}
                  </button>
                </form>

                <form onSubmit={handleCreateSku} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 19 }}>Publish Wholesale SKU to Catalogue</h2>
                  <div className="sd-grid-3">
                    <div className="sd-field">
                      <label htmlFor="sku-biz">Supplier Business</label>
                      <select id="sku-biz" className="sd-select" value={skuBizId} onChange={(e) => setSkuBizId(e.target.value)}>
                        {myBusinesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </select>
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-name">Product Name *</label>
                      <input id="sku-name" className="sd-input" required placeholder="e.g. Sharbati Wheat Grade A" value={skuName} onChange={(e) => setSkuName(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-code">SKU Code *</label>
                      <input id="sku-code" className="sd-input" required placeholder="e.g. WHT-50KG" value={skuCode} onChange={(e) => setSkuCode(e.target.value)} />
                    </div>
                  </div>
                  <div className="sd-grid-4">
                    <div className="sd-field">
                      <label htmlFor="sku-brand">Brand</label>
                      <input id="sku-brand" className="sd-input" value={skuBrand} onChange={(e) => setSkuBrand(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-pack">Pack Size</label>
                      <input id="sku-pack" className="sd-input" required value={skuPack} onChange={(e) => setSkuPack(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-price">Wholesale Price (₹) *</label>
                      <input id="sku-price" type="number" min={1} className="sd-input" required value={skuPrice} onChange={(e) => setSkuPrice(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-moq">MOQ *</label>
                      <input id="sku-moq" type="number" min={1} className="sd-input" required value={skuMoq} onChange={(e) => setSkuMoq(e.target.value)} />
                    </div>
                  </div>
                  <div className="sd-grid-3">
                    <div className="sd-field">
                      <label htmlFor="sku-cat">Category</label>
                      <input id="sku-cat" className="sd-input" value={skuCategory} onChange={(e) => setSkuCategory(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-unit">Unit</label>
                      <input id="sku-unit" className="sd-input" value={skuUnit} onChange={(e) => setSkuUnit(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="sku-gst">GST Rate (%)</label>
                      <input id="sku-gst" type="number" min={0} max={28} className="sd-input" value={skuGst} onChange={(e) => setSkuGst(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="sd-btn sd-btn-lime" style={{ width: "fit-content" }} disabled={savingSku}>
                    {savingSku ? "Publishing…" : "+ Publish Wholesale SKU"}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </div>

      {/* Request RFQ Modal */}
      {rfqTargetProduct && (
        <div className="sd-modal-overlay" role="dialog" aria-modal="true" onClick={() => setRfqTargetProduct(null)}>
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="sd-modal-head">
              <h2>Request Quote: {rfqTargetProduct.name}</h2>
              <button type="button" className="sd-modal-close" onClick={() => setRfqTargetProduct(null)}>×</button>
            </div>
            <form onSubmit={handleCreateRfq} className="sd-form-grid">
              <div className="sd-grid-2">
                <div className="sd-field">
                  <label htmlFor="m-rfq-qty">Quantity (MOQ {rfqTargetProduct.moq}) *</label>
                  <input id="m-rfq-qty" type="number" min={rfqTargetProduct.moq} className="sd-input" required value={rfqQty} onChange={(e) => setRfqQty(e.target.value)} />
                </div>
                <div className="sd-field">
                  <label htmlFor="m-rfq-price">Target Unit Price (₹)</label>
                  <input id="m-rfq-price" type="number" min={1} className="sd-input" value={rfqPrice} onChange={(e) => setRfqPrice(e.target.value)} />
                </div>
              </div>
              <div className="sd-field">
                <label htmlFor="m-rfq-addr">Delivery Shop Address</label>
                <input id="m-rfq-addr" className="sd-input" placeholder="Shop name, bazaar/road, Shrirampur" value={rfqAddress} onChange={(e) => setRfqAddress(e.target.value)} />
              </div>
              <div className="sd-field">
                <label htmlFor="m-rfq-msg">Message to Supplier *</label>
                <textarea id="m-rfq-msg" className="sd-textarea" required placeholder="Mention required dispatch timeline or trade terms..." value={rfqMsg} onChange={(e) => setRfqMsg(e.target.value)} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setRfqTargetProduct(null)}>Cancel</button>
                <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={submittingRfq}>
                  {submittingRfq ? "Sending…" : "Submit RFQ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Trade Dispute Modal */}
      {disputeOrder && (
        <div className="sd-modal-overlay" role="dialog" aria-modal="true" onClick={() => setDisputeOrder(null)}>
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="sd-modal-head">
              <h2>Raise Trade Dispute ({disputeOrder.poNumber})</h2>
              <button type="button" className="sd-modal-close" onClick={() => setDisputeOrder(null)}>×</button>
            </div>
            <form onSubmit={handleRaiseDispute} className="sd-form-grid">
              <div className="sd-field">
                <label htmlFor="disp-reason">Dispute Reason *</label>
                <input id="disp-reason" className="sd-input" required placeholder="e.g. Damaged units, short quantity, invoice mismatch" value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} />
              </div>
              <div className="sd-field">
                <label htmlFor="disp-details">Details & Evidence *</label>
                <textarea id="disp-details" className="sd-textarea" required rows={3} value={disputeDetails} onChange={(e) => setDisputeDetails(e.target.value)} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setDisputeOrder(null)}>Cancel</button>
                <button type="submit" className="sd-btn sd-btn-danger sd-btn-sm" disabled={Boolean(busyId)}>Submit Dispute</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
