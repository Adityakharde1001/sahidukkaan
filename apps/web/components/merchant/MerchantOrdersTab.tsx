"use client";

import { useEffect, useState } from "react";
import {
  ApiError,
  dispatchOrderToDeliveryPool,
  getBusinessBookings,
  getBusinessOrders,
  updateBookingStatus,
  updateOrderStatus,
} from "@/lib/api";
import type { BookingRequest, ConsumerOrder } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";

interface MerchantOrdersTabProps {
  businessId: string;
  token: string;
  onNotify: (message: string) => void;
}

function statusVariant(status: string): "verified" | "pending" | "rejected" | "info" {
  if (status === "COMPLETED" || status === "READY" || status === "CONFIRMED") return "verified";
  if (status === "CANCELLED") return "rejected";
  if (status === "ACCEPTED" || status === "PROCESSING" || status === "DISPATCHED") return "info";
  return "pending";
}

export default function MerchantOrdersTab({
  businessId,
  token,
  onNotify,
}: MerchantOrdersTabProps) {
  const [orders, setOrders] = useState<ConsumerOrder[]>([]);
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bookingNotes, setBookingNotes] = useState<Record<string, string>>({});

  async function loadAll() {
    setLoading(true);
    setApiError(null);
    try {
      const [ordList, bkgList] = await Promise.all([
        getBusinessOrders(businessId, token),
        getBusinessBookings(businessId, token),
      ]);
      setOrders(ordList);
      setBookings(bkgList);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load orders & bookings.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [businessId, token]);

  async function advanceOrder(
    orderId: string,
    status: "ACCEPTED" | "PROCESSING" | "READY" | "DISPATCHED" | "COMPLETED" | "CANCELLED"
  ) {
    setBusyId(orderId);
    try {
      await updateOrderStatus(orderId, { status }, token);
      await loadAll();
      onNotify(`Order updated to ${status}.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update order status.");
    } finally {
      setBusyId(null);
    }
  }

  async function changeBooking(bookingId: string, status: "CONFIRMED" | "COMPLETED" | "CANCELLED") {
    setBusyId(bookingId);
    try {
      await updateBookingStatus(
        bookingId,
        { status, merchantNote: bookingNotes[bookingId]?.trim() || undefined },
        token
      );
      await loadAll();
      onNotify(`Booking marked ${status}.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update booking.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <LoadingState title="Loading merchant orders & bookings…" description="Fetching real-time customer requests from PostgreSQL." />;
  }

  if (apiError) {
    return <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => void loadAll()} />;
  }

  return (
    <div style={{ display: "grid", gap: 26 }}>
      {/* Consumer Orders */}
      <section style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Consumer Orders ({orders.length})</h2>
          <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => void loadAll()}>
            ↻ Refresh
          </button>
        </div>

        {orders.length === 0 ? (
          <EmptyState
            title="No consumer orders yet"
            description="When customers order from your menu or product catalogue, new orders appear here for confirmation and fulfilment."
          />
        ) : (
          orders.map((ord) => (
            <div key={ord.id} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong className="sd-mono">#{ord.orderNumber}</strong>
                    <StatusBadge variant={statusVariant(ord.status)}>{ord.status}</StatusBadge>
                    <span className="sd-badge sd-badge-neutral">{ord.fulfilmentType}</span>
                  </div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    Customer: <strong>{ord.customer?.fullName || "Customer"}</strong>
                    {ord.customerPhone ? ` · 📞 ${ord.customerPhone}` : ""}
                    {ord.customer?.email ? ` · ${ord.customer.email}` : ""}
                  </div>
                  {ord.deliveryAddress && (
                    <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>
                      Address: {ord.deliveryAddress}
                    </div>
                  )}
                  {ord.notes && (
                    <div style={{ fontSize: 12, color: "var(--sd-olive-deep)", marginTop: 2 }}>
                      Note: "{ord.notes}"
                    </div>
                  )}
                </div>

                <div style={{ textAlign: "right" }}>
                  <strong className="sd-tabular" style={{ fontSize: 18 }}>
                    ₹{Number(ord.totalAmount).toLocaleString("en-IN")}
                  </strong>
                  <div style={{ fontSize: 11, color: "var(--sd-muted)" }}>
                    {ord.paymentMethod.replace(/_/g, " ")} · {ord.paymentStatus}
                  </div>
                </div>
              </div>

              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: "grid", gap: 4 }}>
                {ord.items.map((line) => (
                  <li key={line.id}>
                    {line.quantity} × <strong>{line.itemName}</strong>
                    {line.variantName ? ` (${line.variantName})` : ""}
                    {line.addonsSummary ? ` [${line.addonsSummary}]` : ""} — ₹{Number(line.lineTotal).toLocaleString("en-IN")}
                  </li>
                ))}
              </ul>

              {ord.status !== "COMPLETED" && ord.status !== "CANCELLED" && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 6, borderTop: "1px solid var(--sd-border)" }}>
                  {ord.status === "PENDING" && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-lime sd-btn-sm"
                      disabled={busyId === ord.id}
                      onClick={() => void advanceOrder(ord.id, "ACCEPTED")}
                    >
                      Accept Order
                    </button>
                  )}
                  {(ord.status === "PENDING" || ord.status === "ACCEPTED") && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-forest sd-btn-sm"
                      disabled={busyId === ord.id}
                      onClick={() => void advanceOrder(ord.id, "PROCESSING")}
                    >
                      Preparing / Packing
                    </button>
                  )}
                  {(ord.status === "ACCEPTED" || ord.status === "PROCESSING") && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-forest sd-btn-sm"
                      disabled={busyId === ord.id}
                      onClick={() => void advanceOrder(ord.id, "READY")}
                    >
                      Mark Ready
                    </button>
                  )}
                  {ord.fulfilmentType === "DELIVERY" &&
                    (ord.status === "ACCEPTED" || ord.status === "PROCESSING" || ord.status === "READY") && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-secondary sd-btn-sm"
                        disabled={busyId === ord.id}
                        onClick={async () => {
                          setBusyId(ord.id);
                          try {
                            await dispatchOrderToDeliveryPool(businessId, ord.id, token);
                            onNotify(`Order #${ord.orderNumber} sent to verified delivery partner pool!`);
                            await loadAll();
                          } catch (err) {
                            alert(err instanceof Error ? err.message : "Failed to dispatch to delivery pool.");
                          } finally {
                            setBusyId(null);
                          }
                        }}
                      >
                        Dispatch to Delivery Pool
                      </button>
                    )}
                  {ord.fulfilmentType === "DELIVERY" && (ord.status === "READY" || ord.status === "PROCESSING") && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-secondary sd-btn-sm"
                      disabled={busyId === ord.id}
                      onClick={() => void advanceOrder(ord.id, "DISPATCHED")}
                    >
                      Mark Self-Dispatched
                    </button>
                  )}
                  {(ord.status === "READY" || ord.status === "DISPATCHED" || ord.status === "ACCEPTED") && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-lime sd-btn-sm"
                      disabled={busyId === ord.id}
                      onClick={() => void advanceOrder(ord.id, "COMPLETED")}
                    >
                      ✓ Complete & Paid
                    </button>
                  )}
                  <button
                    type="button"
                    className="sd-btn sd-btn-danger sd-btn-sm"
                    disabled={busyId === ord.id}
                    onClick={() => void advanceOrder(ord.id, "CANCELLED")}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      {/* Bookings / Reservations */}
      <section style={{ display: "grid", gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Table Reservations & Bookings ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <EmptyState
            title="No booking requests yet"
            description="Customers can submit reservations or appointments from your profile when Bookings are enabled on your listing."
          />
        ) : (
          bookings.map((bk) => (
            <div key={bk.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <strong>{bk.user?.fullName || "Customer"}</strong>
                    <StatusBadge variant={statusVariant(bk.status)}>{bk.status}</StatusBadge>
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>{bk.bookingType} · {bk.partySize} guests</span>
                  </div>
                  <div style={{ fontSize: 13, marginTop: 4 }}>
                    For: <strong>{new Date(bk.bookingDate).toLocaleString()}</strong> · 📞 {bk.customerPhone}
                  </div>
                  {bk.notes && <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>Request: {bk.notes}</div>}
                </div>
              </div>

              {bk.status !== "COMPLETED" && bk.status !== "CANCELLED" && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input
                    className="sd-input"
                    style={{ flex: 1, minWidth: 200 }}
                    placeholder="Optional confirmation note (e.g. Table #4 ready)"
                    value={bookingNotes[bk.id] ?? bk.merchantNote ?? ""}
                    onChange={(e) => setBookingNotes((p) => ({ ...p, [bk.id]: e.target.value }))}
                  />
                  {bk.status === "PENDING" && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-lime sd-btn-sm"
                      disabled={busyId === bk.id}
                      onClick={() => void changeBooking(bk.id, "CONFIRMED")}
                    >
                      Confirm Booking
                    </button>
                  )}
                  <button
                    type="button"
                    className="sd-btn sd-btn-forest sd-btn-sm"
                    disabled={busyId === bk.id}
                    onClick={() => void changeBooking(bk.id, "COMPLETED")}
                  >
                    Mark Completed
                  </button>
                  <button
                    type="button"
                    className="sd-btn sd-btn-danger sd-btn-sm"
                    disabled={busyId === bk.id}
                    onClick={() => void changeBooking(bk.id, "CANCELLED")}
                  >
                    Decline / Cancel
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
