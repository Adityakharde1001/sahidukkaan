"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  createConsumerOrder,
  getMyBookings,
  getMyConsumerOrders,
  updateBookingStatus,
  updateOrderStatus,
} from "@/lib/api";
import { getStoredAuth, type AuthUser } from "@/lib/auth";
import type { BookingRequest, ConsumerOrder } from "@/types/business";
import type { CartItem } from "@/components/business/BusinessServices";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { Tabs } from "@/components/ui/WorkspaceControls";

const CART_KEY = "sahidukkaan_consumer_cart";

type LegacyCartShape = Partial<CartItem> & { id?: string };

function normalizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CartItem[] = [];
  for (const entry of raw as LegacyCartShape[]) {
    const serviceId = entry.serviceId || entry.id || "";
    if (!serviceId || !entry.businessId || !entry.name) continue;
    items.push({
      cartKey: entry.cartKey || serviceId,
      serviceId,
      businessId: entry.businessId,
      businessName: entry.businessName || "Local Business",
      name: entry.name,
      unitPrice: Number(entry.unitPrice || 0),
      ...(entry.variantName ? { variantName: entry.variantName } : {}),
      ...(entry.addonNames ? { addonNames: entry.addonNames } : {}),
      quantity: Number(entry.quantity || 1),
    });
  }
  return items;
}

function orderBadgeVariant(status: string): "verified" | "pending" | "rejected" | "info" {
  if (status === "COMPLETED" || status === "READY" || status === "CONFIRMED") return "verified";
  if (status === "CANCELLED") return "rejected";
  if (status === "ACCEPTED" || status === "PROCESSING" || status === "DISPATCHED") return "info";
  return "pending";
}

export default function OrdersPage() {
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<"cart" | "orders" | "bookings">("cart");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [fulfilmentType, setFulfilmentType] = useState<"DELIVERY" | "PICKUP" | "DINE_IN">("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState<"CASH_ON_DELIVERY" | "PAY_AT_STORE">("CASH_ON_DELIVERY");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);

  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      setCart(normalizeCart(c));
    } catch {
      // Ignore storage error
    }

    const auth = getStoredAuth();
    setToken(auth.token);
    setUser(auth.user);
    if (auth.user?.phone) setCustomerPhone(auth.user.phone);

    if (auth.token) {
      void loadOrdersAndBookings(auth.token);
    } else {
      setLoading(false);
    }
  }, []);

  async function loadOrdersAndBookings(authToken: string) {
    setLoading(true);
    setApiError(null);
    try {
      const [ordList, bkgList] = await Promise.all([
        getMyConsumerOrders(authToken),
        getMyBookings(authToken),
      ]);
      setOrders(ordList);
      setBookings(bkgList);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load orders and bookings.",
      });
    } finally {
      setLoading(false);
    }
  }

  function persistCart(next: CartItem[]) {
    setCart(next);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }

  function adjustQty(cartKey: string, delta: number) {
    const next = cart
      .map((item) => (item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item))
      .filter((item) => item.quantity > 0);
    persistCart(next);
  }

  const cartBusinessId = cart[0]?.businessId || "";
  const cartBusinessName = cart[0]?.businessName || "";
  const hasMultipleMerchants = useMemo(
    () => new Set(cart.map((i) => i.businessId)).size > 1,
    [cart]
  );
  const subtotal = useMemo(
    () => cart.reduce((sum, i) => sum + Number(i.unitPrice) * i.quantity, 0),
    [cart]
  );

  async function handleCheckoutSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setNotice({ ok: false, text: "Please sign in first to submit an order." });
      return;
    }
    if (cart.length === 0 || hasMultipleMerchants) return;

    setPlacingOrder(true);
    setNotice(null);
    try {
      const created = await createConsumerOrder(
        {
          businessId: cartBusinessId,
          fulfilmentType,
          paymentMethod,
          deliveryAddress: fulfilmentType === "DELIVERY" ? deliveryAddress.trim() : undefined,
          customerPhone: customerPhone.trim() || undefined,
          notes: notes.trim() || undefined,
          promoCode: promoCode.trim() || undefined,
          items: cart.map((item) => ({
            serviceId: item.serviceId,
            quantity: item.quantity,
            variantName: item.variantName,
            addonNames: item.addonNames,
          })),
        },
        token
      );
      persistCart([]);
      setNotes("");
      setPromoCode("");
      await loadOrdersAndBookings(token);
      setActiveTab("orders");
      setNotice({
        ok: true,
        text: `Order #${created.orderNumber} placed with ${cartBusinessName}! Final verified total: ₹${Number(created.totalAmount).toLocaleString("en-IN")}.`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to submit order.",
      });
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleCancelOrder(orderId: string) {
    if (!token) return;
    setBusyId(orderId);
    try {
      await updateOrderStatus(orderId, { status: "CANCELLED", cancellationReason: "Cancelled by customer" }, token);
      await loadOrdersAndBookings(token);
      setNotice({ ok: true, text: "Order cancelled and stock restored." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Unable to cancel order." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelBooking(bookingId: string) {
    if (!token) return;
    setBusyId(bookingId);
    try {
      await updateBookingStatus(bookingId, { status: "CANCELLED" }, token);
      await loadOrdersAndBookings(token);
      setNotice({ ok: true, text: "Reservation / appointment cancelled." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Unable to cancel booking." });
    } finally {
      setBusyId(null);
    }
  }

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 980 }}>
        <header className="sd-page-header">
          <div>
            <h1>Cart, Orders &amp; Bookings</h1>
            <p>Track restaurant orders, bookings, and checkout items.</p>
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
            onChange={(id) => setActiveTab(id as "cart" | "orders" | "bookings")}
            ariaLabel="Consumer orders and bookings tabs"
            items={[
              { id: "cart", label: "Active Cart", count: cart.reduce((s, c) => s + c.quantity, 0) },
              { id: "orders", label: "My Orders", count: orders.length },
              { id: "bookings", label: "My Bookings", count: bookings.length },
            ]}
          />
        </div>

        {/* ACTIVE CART */}
        {activeTab === "cart" && (
          <div style={{ display: "grid", gap: 18 }}>
            {cart.length === 0 ? (
              <EmptyState
                title="Your consumer cart is empty"
                description="Browse verified local restaurants, bakeries, or shops and tap '+ Add to Cart' on any menu or product item."
                actions={
                  <Link href="/food" className="sd-btn sd-btn-lime sd-btn-sm">
                    Browse Food & Dining
                  </Link>
                }
              />
            ) : (
              <form onSubmit={handleCheckoutSubmit} className="sd-card" style={{ padding: 22, display: "grid", gap: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Ordering from {cartBusinessName}</h2>
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      Final item prices, variants, addons, and stock are verified on the server upon submission.
                    </span>
                  </div>
                  <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => persistCart([])}>
                    Clear Cart
                  </button>
                </div>

                {hasMultipleMerchants && (
                  <div className="sd-state-card is-error" style={{ padding: 12 }}>
                    <span style={{ fontSize: 13 }}>
                      Cart contains items from multiple businesses. Please clear the cart and add items from one merchant at a time.
                    </span>
                  </div>
                )}

                <div style={{ display: "grid", gap: 10 }}>
                  {cart.map((item) => (
                    <div
                      key={item.cartKey}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        paddingBottom: 10,
                        borderBottom: "1px solid var(--sd-border)",
                        flexWrap: "wrap",
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 15 }}>{item.name}</strong>
                        <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>
                          ₹{Number(item.unitPrice).toLocaleString("en-IN")} × {item.quantity}
                          {item.variantName ? ` · Variant: ${item.variantName}` : ""}
                          {item.addonNames && item.addonNames.length > 0 ? ` · Add-ons: ${item.addonNames.join(", ")}` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <strong className="sd-tabular" style={{ marginRight: 8 }}>
                          ₹{(Number(item.unitPrice) * item.quantity).toLocaleString("en-IN")}
                        </strong>
                        <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => adjustQty(item.cartKey, -1)}>
                          −
                        </button>
                        <strong className="sd-tabular">{item.quantity}</strong>
                        <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => adjustQty(item.cartKey, 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="sd-grid-2">
                  <div className="sd-field">
                    <label htmlFor="ord-fulfilment">Fulfilment Method</label>
                    <select
                      id="ord-fulfilment"
                      className="sd-select"
                      value={fulfilmentType}
                      onChange={(e) => setFulfilmentType(e.target.value as "DELIVERY" | "PICKUP" | "DINE_IN")}
                    >
                      <option value="DELIVERY">Local Delivery</option>
                      <option value="PICKUP">Self Pickup at Store</option>
                      <option value="DINE_IN">Dine-In</option>
                    </select>
                  </div>
                  <div className="sd-field">
                    <label htmlFor="ord-pay">Payment Method</label>
                    <select
                      id="ord-pay"
                      className="sd-select"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as "CASH_ON_DELIVERY" | "PAY_AT_STORE")}
                    >
                      <option value="CASH_ON_DELIVERY">Cash / UPI on Delivery</option>
                      <option value="PAY_AT_STORE">Pay at Counter / Store</option>
                    </select>
                  </div>
                </div>

                {fulfilmentType === "DELIVERY" && (
                  <div className="sd-field">
                    <label htmlFor="ord-addr">Delivery Address *</label>
                    <input
                      id="ord-addr"
                      className="sd-input"
                      required
                      placeholder="House/Flat no., street, landmark, Shrirampur"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                    />
                  </div>
                )}

                <div className="sd-grid-3">
                  <div className="sd-field">
                    <label htmlFor="ord-phone">Contact Phone</label>
                    <input
                      id="ord-phone"
                      className="sd-input"
                      placeholder="10-digit mobile number"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="ord-promo">Promo / Claim Code (optional)</label>
                    <input
                      id="ord-promo"
                      className="sd-input"
                      placeholder="e.g. SD-XXXX-1234"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                    />
                  </div>
                  <div className="sd-field">
                    <label htmlFor="ord-notes">Order Instructions (optional)</label>
                    <input
                      id="ord-notes"
                      className="sd-input"
                      placeholder="Less spicy, ring doorbell, etc."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTop: "1px solid var(--sd-border)", flexWrap: "wrap", gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 13, color: "var(--sd-muted)" }}>Estimated Item Total (no hidden fees)</div>
                    <strong className="sd-tabular" style={{ fontSize: 22 }}>
                      ₹{subtotal.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  {!user || !token ? (
                    <Link href="/login" className="sd-btn sd-btn-forest">
                      Sign in to Place Order →
                    </Link>
                  ) : (
                    <button
                      type="submit"
                      className="sd-btn sd-btn-lime"
                      disabled={placingOrder || hasMultipleMerchants}
                    >
                      {placingOrder ? "Submitting Order…" : "Place Order Now"}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        )}

        {/* MY ORDERS */}
        {activeTab === "orders" && (
          <div style={{ display: "grid", gap: 14 }}>
            {!user || !token ? (
              <div className="sd-state-card">
                <h3>Sign in to view your order history</h3>
                <div className="sd-state-actions">
                  <Link href="/login" className="sd-btn sd-btn-forest">Log in</Link>
                </div>
              </div>
            ) : loading ? (
              <LoadingState title="Loading your orders…" description="Fetching real-time order statuses from PostgreSQL." />
            ) : apiError ? (
              <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void loadOrdersAndBookings(token)} />
            ) : orders.length === 0 ? (
              <EmptyState title="No orders placed yet" description="Orders you submit from local restaurants or stores appear here with live merchant updates." />
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <div>
                      <strong className="sd-mono" style={{ fontSize: 15 }}>#{ord.orderNumber}</strong>
                      <span style={{ marginLeft: 10, fontWeight: 700 }}>{ord.business?.name || "Merchant"}</span>
                      <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>
                        {new Date(ord.createdAt).toLocaleString()} · {ord.fulfilmentType} · {ord.paymentMethod.replace(/_/g, " ")} ({ord.paymentStatus})
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <StatusBadge variant={orderBadgeVariant(ord.status)}>{ord.status}</StatusBadge>
                      <strong className="sd-tabular" style={{ fontSize: 17 }}>
                        ₹{Number(ord.totalAmount).toLocaleString("en-IN")}
                      </strong>
                    </div>
                  </div>

                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--sd-ink)", display: "grid", gap: 4 }}>
                    {ord.items.map((line) => (
                      <li key={line.id}>
                        {line.quantity} × <strong>{line.itemName}</strong>
                        {line.variantName ? ` (${line.variantName})` : ""}
                        {line.addonsSummary ? ` [${line.addonsSummary}]` : ""} — ₹{Number(line.lineTotal).toLocaleString("en-IN")}
                      </li>
                    ))}
                  </ul>

                  {ord.deliveryAddress && (
                    <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      Delivery to: {ord.deliveryAddress}
                    </div>
                  )}

                  {(ord.status === "PENDING" || ord.status === "ACCEPTED") && (
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="sd-btn sd-btn-danger sd-btn-sm"
                        disabled={busyId === ord.id}
                        onClick={() => void handleCancelOrder(ord.id)}
                      >
                        {busyId === ord.id ? "Cancelling…" : "Cancel Order"}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* MY BOOKINGS */}
        {activeTab === "bookings" && (
          <div style={{ display: "grid", gap: 14 }}>
            {!user || !token ? (
              <div className="sd-state-card">
                <h3>Sign in to view your reservations & appointments</h3>
                <div className="sd-state-actions">
                  <Link href="/login" className="sd-btn sd-btn-forest">Log in</Link>
                </div>
              </div>
            ) : loading ? (
              <LoadingState title="Loading your bookings…" description="Fetching table reservations and appointments." />
            ) : bookings.length === 0 ? (
              <EmptyState title="No bookings yet" description="Reserve a table or service slot directly from supported business profiles." />
            ) : (
              bookings.map((bk) => (
                <div key={bk.id} className="sd-card" style={{ padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <strong>{bk.business?.name || "Business"}</strong>
                      <StatusBadge variant={orderBadgeVariant(bk.status)}>{bk.status}</StatusBadge>
                      <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>{bk.bookingType} · Party of {bk.partySize}</span>
                    </div>
                    <div style={{ fontSize: 13, marginTop: 4 }}>
                      Scheduled: <strong>{new Date(bk.bookingDate).toLocaleString()}</strong> · Phone: {bk.customerPhone}
                    </div>
                    {bk.notes && <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>Your note: {bk.notes}</div>}
                    {bk.merchantNote && (
                      <div style={{ fontSize: 12, color: "var(--sd-olive-deep)", marginTop: 4, fontWeight: 600 }}>
                        Merchant update: {bk.merchantNote}
                      </div>
                    )}
                  </div>
                  {(bk.status === "PENDING" || bk.status === "CONFIRMED") && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-secondary sd-btn-sm"
                      disabled={busyId === bk.id}
                      onClick={() => void handleCancelBooking(bk.id)}
                    >
                      {busyId === bk.id ? "Cancelling…" : "Cancel Booking"}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </main>
  );
}
