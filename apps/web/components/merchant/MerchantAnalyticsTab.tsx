"use client";

import { useEffect, useState } from "react";
import { ApiError, getBusinessAnalytics } from "@/lib/api";
import type { MerchantAnalyticsSummary } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, LoadingState } from "@/components/ui/StateCards";

interface MerchantAnalyticsTabProps {
  businessId: string;
  businessName: string;
  token: string;
  onJumpToTab?: (tab: "catalogue" | "business" | "orders") => void;
}

export default function MerchantAnalyticsTab({
  businessId,
  businessName,
  token,
  onJumpToTab,
}: MerchantAnalyticsTabProps) {
  const [days, setDays] = useState<number>(30);
  const [summary, setSummary] = useState<MerchantAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  async function loadStats() {
    setLoading(true);
    setApiError(null);
    try {
      const data = await getBusinessAnalytics(businessId, token, days);
      setSummary(data);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load merchant analytics.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStats();
  }, [businessId, token, days]);

  if (loading) {
    return <LoadingState title="Calculating merchant analytics…" description="Aggregating verified views, calls, directions, enquiries, and actual order totals." />;
  }

  if (apiError || !summary) {
    return (
      <ApiErrorState
        isOffline={Boolean(apiError?.isOffline)}
        description={apiError?.message || "Analytics unavailable."}
        onRetry={() => void loadStats()}
      />
    );
  }

  return (
    <div style={{ display: "grid", gap: 22 }}>
      {/* Window Selector */}
      <div className="sd-card" style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <strong style={{ fontSize: 16 }}>Live Intelligence for {businessName}</strong>
          <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
            Engagement events are tracked strictly separately from completed consumer orders and revenue.
          </div>
        </div>
        <div className="sd-pill-row">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={`sd-pill-btn ${days === d ? "is-active" : ""}`}
              onClick={() => setDays(d)}
            >
              Last {d} days
            </button>
          ))}
        </div>
      </div>

      {/* Discovery & Customer Actions */}
      <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>Customer Discovery & Actions (Last {summary.windowDays}d)</h2>
        <div className="sd-grid-4">
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Profile Views</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6 }}>
              {summary.engagement.profileViews}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
              {summary.engagement.uniqueLoggedInVisitors} unique signed-in visitors
            </span>
          </div>
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Call & Directions Clicks</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6 }}>
              {summary.engagement.callClicks + summary.engagement.directionsClicks}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
              {summary.engagement.callClicks} calls · {summary.engagement.directionsClicks} maps
            </span>
          </div>
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Enquiries & Bookings</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6 }}>
              {summary.engagement.enquiries + summary.engagement.bookings}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
              {summary.engagement.enquiries} enquiries · {summary.engagement.bookings} bookings
            </span>
          </div>
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Profile Completeness</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6, color: "var(--sd-olive-deep)" }}>
              {summary.profileCompleteness.score}%
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
              {summary.profileCompleteness.checks.filter((c) => c.ok).length} / {summary.profileCompleteness.checks.length} trust signals
            </span>
          </div>
        </div>
      </section>

      {/* Real Commerce & Revenue */}
      <section style={{ display: "grid", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17 }}>Actual Consumer Commerce Revenue (Last {summary.windowDays}d)</h2>
        <div className="sd-grid-3">
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Active / Non-Cancelled Orders</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6 }}>
              {summary.commerce.ordersCount}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>
              {summary.commerce.completedOrdersCount} completed · {summary.commerce.cancelledOrdersCount} cancelled
            </span>
          </div>
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Gross Order Value</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6 }}>
              ₹{summary.commerce.grossOrderValue.toLocaleString("en-IN")}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>Sum of non-cancelled orders</span>
          </div>
          <div className="sd-card" style={{ padding: 18 }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Completed Revenue</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 28, marginTop: 6, color: "#23834A" }}>
              ₹{summary.commerce.completedRevenue.toLocaleString("en-IN")}
            </strong>
            <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>Settled completed orders only</span>
          </div>
        </div>
      </section>

      <div className="sd-grid-2">
        {/* Profile Completeness Recommendations */}
        <div className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Listing Completeness Checklist</h3>
            <StatusBadge variant={summary.profileCompleteness.score >= 85 ? "verified" : "pending"}>
              {summary.profileCompleteness.score}%
            </StatusBadge>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 13 }}>
            {summary.profileCompleteness.checks.map((chk) => (
              <li key={chk.key} style={{ color: chk.ok ? "var(--sd-ink)" : "#8C5D15" }}>
                {chk.ok ? "✓" : "○"} {chk.label}
              </li>
            ))}
          </ul>
          {onJumpToTab && (
            <div>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => onJumpToTab("catalogue")}>
                Update Catalogue & Hours →
              </button>
            </div>
          )}
        </div>

        {/* Low Stock & Top Items */}
        <div className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Smart Stock Alerts & Top Sellers</h3>
          {summary.inventoryAlerts.length > 0 ? (
            <div style={{ display: "grid", gap: 6 }}>
              <strong style={{ fontSize: 12, color: "#b42318" }}>
                Low / Unavailable Inventory ({summary.inventoryAlerts.length}):
              </strong>
              {summary.inventoryAlerts.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>{item.name}</span>
                  <StatusBadge variant="rejected">
                    {item.isAvailable === false ? "Marked Unavailable" : `${item.stockQty ?? 0} left`}
                  </StatusBadge>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)" }}>
              No low-stock alerts right now.
            </p>
          )}

          {summary.commerce.topItems.length > 0 && (
            <div style={{ display: "grid", gap: 6, paddingTop: 10, borderTop: "1px solid var(--sd-border)" }}>
              <strong style={{ fontSize: 12 }}>Top Ordered Items:</strong>
              {summary.commerce.topItems.map((top) => (
                <div key={top.itemName} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <span>{top.itemName} ({top.quantitySold} sold)</span>
                  <strong className="sd-tabular">₹{top.revenue.toLocaleString("en-IN")}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

