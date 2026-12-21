"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  acceptDeliveryAssignment,
  ApiError,
  getAvailableDeliveries,
  getDeliveryProfile,
  getMyDeliveries,
  getMyDeliveryIssues,
  registerDeliveryPartner,
  reportDeliveryIssue,
  setDeliveryAvailability,
  updateDeliveryProgress,
} from "@/lib/api";
import { getStoredAuth, type AuthUser } from "@/lib/auth";
import type {
  DeliveryAssignment,
  DeliveryIssue,
  DeliveryPartnerProfile,
} from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { DataTable, Tabs } from "@/components/ui/WorkspaceControls";

type DeliveryTab = "overview" | "available" | "accepted" | "history" | "issues";

function assignmentBadgeVariant(status: string): "verified" | "pending" | "rejected" | "info" {
  if (status === "DELIVERED") return "verified";
  if (status === "CANCELLED" || status === "ISSUE_REPORTED") return "rejected";
  if (status === "ACCEPTED" || status === "PICKED_UP" || status === "IN_TRANSIT") return "info";
  return "pending";
}

export default function DeliveryPartnerPage() {
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<DeliveryTab>("overview");

  const [profile, setProfile] = useState<DeliveryPartnerProfile | null>(null);
  const [availablePool, setAvailablePool] = useState<DeliveryAssignment[]>([]);
  const [myAssignments, setMyAssignments] = useState<DeliveryAssignment[]>([]);
  const [issues, setIssues] = useState<DeliveryIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Onboarding form fields
  const [vehicleType, setVehicleType] = useState("Two-Wheeler");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [operatingCity, setOperatingCity] = useState("Shrirampur");
  const [savingProfile, setSavingProfile] = useState(false);

  // POD notes & issue report
  const [podNotes, setPodNotes] = useState<Record<string, string>>({});
  const [issueText, setIssueText] = useState("");
  const [issueAssignmentId, setIssueAssignmentId] = useState("");
  const [savingIssue, setSavingIssue] = useState(false);

  async function loadDeliveryWorkspace(authToken: string) {
    setLoading(true);
    setApiError(null);
    try {
      const prof = await getDeliveryProfile(authToken);
      setProfile(prof);
      if (prof) {
        setVehicleType(prof.vehicleType);
        setVehicleNumber(prof.vehicleNumber || "");
        setLicenseNumber(prof.licenseNumber || "");
        setOperatingCity(prof.operatingCity);
      }

      const [mineList, issueList, poolList] = await Promise.all([
        getMyDeliveries(authToken).catch(() => []),
        getMyDeliveryIssues(authToken).catch(() => []),
        prof?.verificationStatus === "VERIFIED"
          ? getAvailableDeliveries(authToken).catch(() => [])
          : Promise.resolve([]),
      ]);
      setMyAssignments(mineList);
      setIssues(issueList);
      setAvailablePool(poolList);
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load delivery partner workspace.",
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
    if (auth.token) {
      void loadDeliveryWorkspace(auth.token);
    } else {
      setLoading(false);
    }
  }, []);

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setNotice(null);
    try {
      await registerDeliveryPartner(
        {
          vehicleType,
          vehicleNumber: vehicleNumber.trim() || undefined,
          licenseNumber: licenseNumber.trim() || undefined,
          operatingCity: operatingCity.trim() || "Shrirampur",
        },
        token
      );
      await loadDeliveryWorkspace(token);
      setNotice({
        ok: true,
        text: "Delivery partner profile saved! Admin verification approves fleet dispatch eligibility.",
      });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to save profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleToggleAvailability() {
    if (!token || !profile) return;
    setBusyId("availability");
    try {
      const updated = await setDeliveryAvailability(!profile.isAvailable, token);
      setProfile(updated);
      setNotice({
        ok: true,
        text: updated.isAvailable ? "You are now ONLINE for local deliveries." : "Marked OFFLINE.",
      });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Could not change status." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleAccept(assignmentId: string) {
    if (!token) return;
    setBusyId(assignmentId);
    setNotice(null);
    try {
      await acceptDeliveryAssignment(assignmentId, token);
      await loadDeliveryWorkspace(token);
      setActiveTab("accepted");
      setNotice({ ok: true, text: "Assignment accepted! Pickup & customer destination details unlocked." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Could not accept assignment." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleProgress(
    assignmentId: string,
    status: "PICKED_UP" | "IN_TRANSIT" | "DELIVERED"
  ) {
    if (!token) return;
    setBusyId(assignmentId);
    setNotice(null);
    try {
      await updateDeliveryProgress(
        assignmentId,
        {
          status,
          ...(status === "DELIVERED" ? { proofOfDeliveryNote: podNotes[assignmentId]?.trim() || "" } : {}),
        },
        token
      );
      await loadDeliveryWorkspace(token);
      setNotice({ ok: true, text: `Delivery assignment updated to ${status}.` });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Could not update assignment." });
    } finally {
      setBusyId(null);
    }
  }

  async function handleIssueSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !issueText.trim()) return;
    setSavingIssue(true);
    try {
      await reportDeliveryIssue(
        {
          assignmentId: issueAssignmentId || undefined,
          summary: issueText.trim(),
        },
        token
      );
      setIssueText("");
      setIssueAssignmentId("");
      await loadDeliveryWorkspace(token);
      setNotice({ ok: true, text: "Route issue logged with Operations & Admin." });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : "Failed to log issue." });
    } finally {
      setSavingIssue(false);
    }
  }

  const activeDeliveries = myAssignments.filter(
    (a) => a.status === "ACCEPTED" || a.status === "PICKED_UP" || a.status === "IN_TRANSIT"
  );
  const completedHistory = myAssignments.filter(
    (a) => a.status === "DELIVERED" || a.status === "CANCELLED" || a.status === "ISSUE_REPORTED"
  );

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1>Delivery Partner</h1>
              {profile && (
                <StatusBadge
                  variant={
                    profile.verificationStatus === "VERIFIED"
                      ? "verified"
                      : profile.verificationStatus === "REJECTED"
                        ? "rejected"
                        : "pending"
                  }
                >
                  {profile.verificationStatus}
                </StatusBadge>
              )}
            </div>
            <p>Manage availability, active pickups, delivery history, and route issues.</p>
          </div>

          {profile?.verificationStatus === "VERIFIED" && (
            <button
              type="button"
              className={`sd-btn sd-btn-sm ${profile.isAvailable ? "sd-btn-lime" : "sd-btn-secondary"}`}
              disabled={busyId === "availability"}
              onClick={() => void handleToggleAvailability()}
            >
              {profile.isAvailable ? "● Online for Dispatch" : "○ Go Online"}
            </button>
          )}
        </header>

        {notice && (
          <div className={`sd-state-card ${notice.ok ? "is-info" : "is-error"}`} role="status" style={{ padding: "10px 14px", marginBottom: 16 }}>
            <strong style={{ fontSize: 13 }}>{notice.text}</strong>
          </div>
        )}

        <div style={{ marginBottom: 18 }}>
          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as DeliveryTab)}
            items={[
              { id: "overview", label: "Profile" },
              { id: "available", label: "Available", count: availablePool.length },
              { id: "accepted", label: "Active", count: activeDeliveries.length },
              { id: "history", label: "History", count: completedHistory.length },
              { id: "issues", label: "Issues", count: issues.length },
            ]}
          />
        </div>

        {loading ? (
          <LoadingState title="Loading delivery workspace…" />
        ) : apiError ? (
          <ApiErrorState isOffline={apiError.isOffline} description={apiError.message} onRetry={() => token && void loadDeliveryWorkspace(token)} />
        ) : !user || !token ? (
          <EmptyState
            title="Sign in to access Delivery Partner tools"
            description="Operate deliveries using your single SahiDukkaan account without creating duplicate credentials."
            actions={<Link href="/login" className="sd-btn sd-btn-forest sd-btn-sm">Log in →</Link>}
          />
        ) : (
          <>
            {activeTab === "overview" && (
              <div className="sd-card" style={{ padding: 26, maxWidth: 720, display: "grid", gap: 18 }}>
                <form onSubmit={handleRegisterSubmit} className="sd-form-grid">
                  <h2 style={{ margin: 0, fontSize: 19 }}>
                    {profile ? "Update Delivery Partner Profile" : "Partner Registration"} ({user.fullName})
                  </h2>
                  <div className="sd-grid-2">
                    <div className="sd-field">
                      <label htmlFor="del-vehicle">Vehicle Type</label>
                      <select id="del-vehicle" className="sd-select" value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                        <option value="Two-Wheeler">Two-Wheeler (Food & Retail)</option>
                        <option value="Three-Wheeler / Tempo">Three-Wheeler / Carrier (Bulk)</option>
                        <option value="Bicycle / Walker">Bicycle (Hyperlocal Shrirampur)</option>
                      </select>
                    </div>
                    <div className="sd-field">
                      <label htmlFor="del-city">Operating City / Zone *</label>
                      <input id="del-city" className="sd-input" value={operatingCity} onChange={(e) => setOperatingCity(e.target.value)} required />
                    </div>
                  </div>
                  <div className="sd-grid-2">
                    <div className="sd-field">
                      <label htmlFor="del-reg">Vehicle Number (optional)</label>
                      <input id="del-reg" className="sd-input" placeholder="e.g. MH-17-AB-1234" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} />
                    </div>
                    <div className="sd-field">
                      <label htmlFor="del-lic">Driving Licence # (optional)</label>
                      <input id="del-lic" className="sd-input" placeholder="e.g. MH17202500991" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="sd-btn sd-btn-lime" style={{ width: "fit-content" }} disabled={savingProfile}>
                    {savingProfile ? "Saving…" : profile ? "Update Partner Details" : "Submit Partner Registration"}
                  </button>
                </form>
              </div>
            )}

            {activeTab === "available" && (
              <div style={{ display: "grid", gap: 14 }}>
                {profile?.verificationStatus !== "VERIFIED" ? (
                  <EmptyState
                    title="Partner verification pending"
                    description="Register your vehicle & zone in Partner Profile and have a SahiDukkaan Admin approve your profile before accepting assignments."
                  />
                ) : availablePool.length === 0 ? (
                  <EmptyState
                    title="No unallocated delivery tasks in your city right now"
                    description={`Dispatched orders in ${profile.operatingCity} appear here immediately when merchants click 'Dispatch to Delivery Pool'.`}
                  />
                ) : (
                  availablePool.map((task) => (
                    <div key={task.id} className="sd-card" style={{ padding: 18, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                      <div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <strong>Pickup: {task.business?.name || "Merchant"}</strong>
                          <StatusBadge variant="pending">{task.status}</StatusBadge>
                        </div>
                        <div style={{ fontSize: 13, color: "var(--sd-muted)", marginTop: 4 }}>
                          {task.pickupAddress} · Drop address & phone unlock upon acceptance
                        </div>
                      </div>
                      <button
                        type="button"
                        className="sd-btn sd-btn-lime sd-btn-sm"
                        disabled={busyId === task.id}
                        onClick={() => void handleAccept(task.id)}
                      >
                        {busyId === task.id ? "Accepting…" : "Accept Assignment"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "accepted" && (
              <div style={{ display: "grid", gap: 16 }}>
                {activeDeliveries.length === 0 ? (
                  <EmptyState title="No active deliveries assigned" description="Accept an assignment from Available Assignments to begin pickup & delivery." />
                ) : (
                  activeDeliveries.map((task) => (
                    <div key={task.id} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <strong>Order {task.consumerOrder ? `#${task.consumerOrder.orderNumber}` : task.id.slice(0, 8)}</strong>
                          <span style={{ marginLeft: 10, fontSize: 13, color: "var(--sd-muted)" }}>{task.business?.name}</span>
                        </div>
                        <StatusBadge variant={assignmentBadgeVariant(task.status)}>{task.status}</StatusBadge>
                      </div>

                      <div style={{ fontSize: 13, display: "grid", gap: 4, background: "var(--sd-bg)", padding: 12, borderRadius: 10 }}>
                        <div><strong>Pickup Address:</strong> {task.pickupAddress} {task.business?.phone ? `(${task.business.phone})` : ""}</div>
                        <div><strong>Destination:</strong> {task.dropAddress}</div>
                        <div><strong>Recipient Phone:</strong> {task.customerPhone || "Not provided"}</div>
                        {task.consumerOrder && (
                          <div><strong>Collect / Payment:</strong> ₹{Number(task.consumerOrder.totalAmount).toLocaleString("en-IN")} ({task.consumerOrder.paymentMethod.replace(/_/g, " ")})</div>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        {task.status === "ACCEPTED" && (
                          <button type="button" className="sd-btn sd-btn-forest sd-btn-sm" disabled={busyId === task.id} onClick={() => void handleProgress(task.id, "PICKED_UP")}>
                            Confirm Pickup
                          </button>
                        )}
                        {(task.status === "ACCEPTED" || task.status === "PICKED_UP") && (
                          <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" disabled={busyId === task.id} onClick={() => void handleProgress(task.id, "IN_TRANSIT")}>
                            Mark In Transit
                          </button>
                        )}
                        <input
                          className="sd-input"
                          style={{ flex: 1, minWidth: 200 }}
                          placeholder="Proof of Delivery note (recipient name / OTP / handoff note)"
                          value={podNotes[task.id] || ""}
                          onChange={(e) => setPodNotes((p) => ({ ...p, [task.id]: e.target.value }))}
                        />
                        <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" disabled={busyId === task.id} onClick={() => void handleProgress(task.id, "DELIVERED")}>
                          Complete Delivery (POD)
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === "history" && (
              <DataTable
                rowKey={(r) => r.id}
                rows={completedHistory}
                emptyText="No completed delivery assignments yet."
                columns={[
                  { key: "pickup", header: "Merchant", render: (r) => r.business?.name || "Merchant" },
                  { key: "drop", header: "Destination", render: (r) => r.dropAddress || "—" },
                  { key: "status", header: "Status", render: (r) => <StatusBadge variant={assignmentBadgeVariant(r.status)}>{r.status}</StatusBadge> },
                  { key: "pod", header: "Proof of Delivery", render: (r) => r.proofOfDeliveryNote || "—" },
                ]}
              />
            )}

            {activeTab === "issues" && (
              <div style={{ display: "grid", gap: 20 }}>
                <div className="sd-card" style={{ padding: 22, maxWidth: 680 }}>
                  <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Report Route or Fulfilment Issue</h2>
                  <form onSubmit={handleIssueSubmit} className="sd-form-grid">
                    {myAssignments.length > 0 && (
                      <div className="sd-field">
                        <label htmlFor="iss-asn">Related Assignment (optional)</label>
                        <select id="iss-asn" className="sd-select" value={issueAssignmentId} onChange={(e) => setIssueAssignmentId(e.target.value)}>
                          <option value="">General route issue</option>
                          {myAssignments.map((a) => (
                            <option key={a.id} value={a.id}>{a.business?.name} — {a.status}</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <textarea
                      className="sd-textarea"
                      value={issueText}
                      onChange={(e) => setIssueText(e.target.value)}
                      placeholder="Describe merchant delay, unreachable recipient, or road block..."
                      required
                    />
                    <button type="submit" className="sd-btn sd-btn-forest" style={{ width: "fit-content" }} disabled={savingIssue}>
                      {savingIssue ? "Submitting…" : "Submit Issue Report"}
                    </button>
                  </form>
                </div>

                <DataTable
                  rowKey={(r) => r.id}
                  rows={issues}
                  emptyText="No delivery issues logged."
                  columns={[
                    { key: "summary", header: "Issue Description", render: (r) => r.summary },
                    { key: "status", header: "Status", render: (r) => <StatusBadge variant={r.status === "RESOLVED" ? "verified" : "pending"}>{r.status}</StatusBadge> },
                    { key: "time", header: "Logged", render: (r) => new Date(r.createdAt).toLocaleString() },
                  ]}
                />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
