"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  createCategory,
  createSubcategory,
  deactivateBusiness,
  getAdminAuditLogs,
  getAdminBusinesses,
  getAdminCampaigns,
  getAdminDeliveryOverview,
  getAdminDisputes,
  getAdminDocuments,
  getAdminReports,
  getAdminSuppliers,
  getAdminUsers,
  getCategories,
  governAdminUser,
  resolveAdminDispute,
  resolveAdminReport,
  resolveMediaUrl,
  reviewVerificationDocument,
  updateCampaignStatus,
  verifyAdminDeliveryPartner,
  verifyAdminSupplier,
  verifyBusiness,
  type Category,
} from "@/lib/api";
import { getStoredAuth, hasRole } from "@/lib/auth";
import type {
  AdminUserSummary,
  AuditLogEntry,
  Business,
  DeliveryAssignment,
  DeliveryIssue,
  DeliveryPartnerProfile,
  PromotionCampaign,
  SupplierProfile,
  TradeDispute,
  VerificationDocument,
} from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import { ApiErrorState, LoadingState } from "@/components/ui/StateCards";
import { ConfirmDialog, DataTable, Tabs } from "@/components/ui/WorkspaceControls";
import "./admin.css";

type FilterStatus = "PENDING" | "VERIFIED" | "REJECTED" | "ALL";
type AdminModule =
  | "verifications"
  | "overview"
  | "moderation"
  | "merchants"
  | "documents"
  | "categories"
  | "audit"
  | "users"
  | "reviews"
  | "campaigns"
  | "suppliers"
  | "disputes"
  | "delivery"
  | "analytics";

export default function AdminDashboardPage() {
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [activeModule, setActiveModule] = useState<AdminModule>("verifications");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [documents, setDocuments] = useState<VerificationDocument[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [campaigns, setCampaigns] = useState<PromotionCampaign[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierProfile[]>([]);
  const [disputes, setDisputes] = useState<TradeDispute[]>([]);
  const [deliveryOverview, setDeliveryOverview] = useState<{
    partners: DeliveryPartnerProfile[];
    assignments: DeliveryAssignment[];
    issues: DeliveryIssue[];
  }>({ partners: [], assignments: [], issues: [] });
  const [adminUsers, setAdminUsers] = useState<AdminUserSummary[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [reports, setReports] = useState<Array<{
    id: string;
    targetType: string;
    reason: string;
    details?: string | null;
    status: string;
    adminNotes?: string | null;
    createdAt: string;
    business?: { id: string; name: string; city: string } | null;
    review?: { id: string; rating: number; comment?: string | null; isHidden: boolean; user?: { fullName: string } } | null;
    reporter?: { fullName: string; email: string } | null;
  }>>([]);

  const [filter, setFilter] = useState<FilterStatus>("PENDING");
  const [tableSearch, setTableSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    type: "REJECT" | "DEACTIVATE";
    business: Business;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Category creation state
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("");
  const [newSubCatId, setNewSubCatId] = useState("");
  const [newSubName, setNewSubName] = useState("");
  const [catToast, setCatToast] = useState("");

  useEffect(() => {
    setMounted(true);
    const { token: storedToken, user } = getStoredAuth();
    if (storedToken && hasRole(user, "ADMIN")) {
      setToken(storedToken);
      setIsAdmin(true);
      void loadAdminWorkspace(storedToken);
      return;
    }
    setLoading(false);
  }, []);

  async function loadAdminWorkspace(authToken: string) {
    setLoading(true);
    setApiError(null);

    try {
      const [bizList, docList, logList, catList, repList, cmpList, supList, dispList, delData, usrList] = await Promise.all([
        getAdminBusinesses(undefined, authToken),
        getAdminDocuments(authToken).catch(() => []),
        getAdminAuditLogs(authToken, 80).catch(() => []),
        getCategories().catch(() => []),
        getAdminReports(authToken).catch(() => []),
        getAdminCampaigns(authToken).catch(() => []),
        getAdminSuppliers(authToken).catch(() => []),
        getAdminDisputes(authToken).catch(() => []),
        getAdminDeliveryOverview(authToken).catch(() => ({ partners: [], assignments: [], issues: [] })),
        getAdminUsers(authToken).catch(() => []),
      ]);
      setBusinesses(bizList);
      setDocuments(docList);
      setAuditLogs(logList);
      setCategories(catList);
      setReports(repList);
      setCampaigns(cmpList);
      setSuppliers(supList);
      setDisputes(dispList);
      setDeliveryOverview(delData);
      setAdminUsers(usrList);
      if (catList[0] && !newSubCatId) setNewSubCatId(catList[0].id);
    } catch (err: unknown) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load admin workspace",
      });
    } finally {
      setLoading(false);
    }
  }

  async function refreshAuditLogs(authToken: string) {
    try {
      const logs = await getAdminAuditLogs(authToken, 80);
      setAuditLogs(logs);
    } catch {
      // Non-blocking refresh
    }
  }

  async function executeVerify(
    business: Business,
    newStatus: "VERIFIED" | "REJECTED",
    reason?: string
  ) {
    if (!token) return;
    setActionLoadingId(business.id);
    try {
      const updated = await verifyBusiness(business.id, newStatus, token, reason);
      setBusinesses((prev) =>
        prev.map((b) =>
          b.id === business.id
            ? {
                ...b,
                verificationStatus: updated.verificationStatus,
                verifiedAt: updated.verifiedAt,
                rejectionReason: updated.rejectionReason,
              }
            : b
        )
      );
      setPendingConfirm(null);
      setRejectionReason("");
      await refreshAuditLogs(token);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to update verification status");
    } finally {
      setActionLoadingId(null);
    }
  }

  async function executeDeactivate(business: Business) {
    if (!token) return;
    setActionLoadingId(business.id);
    try {
      await deactivateBusiness(business.id, token);
      setBusinesses((prev) =>
        prev.map((b) => (b.id === business.id ? { ...b, isActive: false } : b))
      );
      setPendingConfirm(null);
      await refreshAuditLogs(token);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to deactivate business");
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleReviewDocument(
    doc: VerificationDocument,
    status: "VERIFIED" | "REJECTED"
  ) {
    if (!token) return;
    const notes =
      status === "REJECTED"
        ? window.prompt("Optional reviewer note for rejection:", doc.reviewerNotes || "") ?? undefined
        : "Reviewed and accepted by SahiDukkaan Admin";
    setActionLoadingId(doc.id);
    try {
      const updated = await reviewVerificationDocument(
        doc.businessId,
        doc.id,
        { status, reviewerNotes: notes },
        token
      );
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id ? { ...d, status: updated.status, reviewerNotes: updated.reviewerNotes } : d
        )
      );
      await refreshAuditLogs(token);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to review document");
    } finally {
      setActionLoadingId(null);
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!token || !newCatName.trim()) return;
    try {
      const created = await createCategory(
        { name: newCatName.trim(), icon: newCatIcon.trim() || undefined },
        token
      );
      setCategories((prev) => [...prev, created]);
      setNewCatName("");
      setNewCatIcon("");
      setCatToast(`Created category "${created.name}".`);
      await refreshAuditLogs(token);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to create category");
    }
  }

  async function handleCreateSubcategory(e: FormEvent) {
    e.preventDefault();
    if (!token || !newSubCatId || !newSubName.trim()) return;
    try {
      const created = await createSubcategory(newSubCatId, { name: newSubName.trim() }, token);
      setCategories((prev) =>
        prev.map((c) =>
          c.id === newSubCatId ? { ...c, subcategories: [...c.subcategories, created] } : c
        )
      );
      setNewSubName("");
      setCatToast(`Added subcategory "${created.name}".`);
      await refreshAuditLogs(token);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to create subcategory");
    }
  }

  const pendingCount = useMemo(
    () => businesses.filter((b) => b.verificationStatus === "PENDING").length,
    [businesses]
  );
  const verifiedCount = useMemo(
    () => businesses.filter((b) => b.verificationStatus === "VERIFIED").length,
    [businesses]
  );
  const rejectedCount = useMemo(
    () => businesses.filter((b) => b.verificationStatus === "REJECTED").length,
    [businesses]
  );
  const pendingDocsCount = useMemo(
    () => documents.filter((d) => d.status === "PENDING").length,
    [documents]
  );

  const displayedBusinesses = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return businesses
      .filter((b) => (filter === "ALL" ? true : b.verificationStatus === filter))
      .filter((b) =>
        !q
          ? true
          : b.name.toLowerCase().includes(q) ||
            (b.city || "").toLowerCase().includes(q) ||
            (b.owner?.fullName || "").toLowerCase().includes(q)
      );
  }, [businesses, filter, tableSearch]);

  const uniqueMerchants = useMemo(() => {
    const map = new Map<string, { id: string; fullName: string; email: string; count: number }>();
    for (const b of businesses) {
      if (b.owner?.id) {
        const existing = map.get(b.owner.id);
        map.set(b.owner.id, {
          id: b.owner.id,
          fullName: b.owner.fullName,
          email: b.owner.email || "—",
          count: (existing?.count || 0) + 1,
        });
      }
    }
    return Array.from(map.values());
  }, [businesses]);

  if (!mounted) return null;

  if (!isAdmin) {
    return (
      <main className="sd-page">
        <div className="sd-container" style={{ maxWidth: 640 }}>
          <div className="sd-state-card is-error">
            <h3>Administration Access Required</h3>
            <p>
              Sign in with an administrator (<strong>ADMIN</strong>) account to verify listings, review documents, and manage platform moderation.
            </p>
            <div className="sd-state-actions">
              <Link href="/login" className="sd-btn sd-btn-forest">Log in as Admin</Link>
              <Link href="/explore" className="sd-btn sd-btn-secondary">Back to Explore</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const pendingCampaigns = campaigns.filter((c) => c.status === "PENDING_APPROVAL" || c.status === "SUBMITTED").length;
  const pendingSuppliers = suppliers.filter((s) => s.verificationStatus === "PENDING").length;
  const openDisputes = disputes.filter((d) => d.status === "OPEN" || d.status === "UNDER_REVIEW").length;
  const pendingDelivery = deliveryOverview.partners.filter((p) => p.verificationStatus === "PENDING").length;

  const adminGroups: Array<{
    id: string;
    label: string;
    count?: number;
    modules: Array<{ id: AdminModule; label: string; count?: number }>;
  }> = [
    {
      id: "verifications_group",
      label: "Verifications",
      count: pendingCount + pendingDocsCount + pendingCampaigns,
      modules: [
        { id: "verifications", label: "Business Verification", count: pendingCount },
        { id: "documents", label: "Document Review", count: pendingDocsCount },
        { id: "campaigns", label: "Campaign Approvals", count: pendingCampaigns },
      ],
    },
    {
      id: "directory_group",
      label: "Directory & Reviews",
      modules: [
        { id: "moderation", label: "All Listings", count: businesses.length },
        { id: "categories", label: "Categories", count: categories.length },
        { id: "reviews", label: "Review Reports" },
      ],
    },
    {
      id: "partners_group",
      label: "Users & Partners",
      count: pendingSuppliers || undefined,
      modules: [
        { id: "merchants", label: "Merchants", count: uniqueMerchants.length },
        { id: "suppliers", label: "Suppliers", count: pendingSuppliers },
        { id: "users", label: "Users & Roles", count: adminUsers.length },
      ],
    },
    {
      id: "disputes_group",
      label: "Disputes & Fleet",
      count: openDisputes + pendingDelivery || undefined,
      modules: [
        { id: "disputes", label: "Disputes", count: openDisputes },
        { id: "delivery", label: "Delivery Partners", count: pendingDelivery },
      ],
    },
    {
      id: "insights_group",
      label: "Platform & Audit",
      modules: [
        { id: "overview", label: "Platform Overview" },
        { id: "analytics", label: "Analytics" },
        { id: "audit", label: "Audit Logs", count: auditLogs.length },
      ],
    },
  ];

  const activeAdminGroup =
    adminGroups.find((g) => g.modules.some((m) => m.id === activeModule)) || adminGroups[0];

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Administration</h1>
            <p>Verify businesses, review compliance documents, and manage platform moderation.</p>
          </div>
        </header>

        <div className="sd-grid-4" style={{ marginBottom: 18 }}>
          <div className="sd-card" style={{ padding: "14px 16px" }}>
            <span style={{ fontSize: 12, color: "var(--sd-warning)", fontWeight: 700 }}>Pending Verification</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 24, marginTop: 4, color: "#9e630b" }}>
              {pendingCount}
            </strong>
          </div>
          <div className="sd-card" style={{ padding: "14px 16px" }}>
            <span style={{ fontSize: 12, color: "var(--sd-success)", fontWeight: 700 }}>Verified Listings</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 24, marginTop: 4, color: "var(--sd-success)" }}>
              {verifiedCount}
            </strong>
          </div>
          <div className="sd-card" style={{ padding: "14px 16px" }}>
            <span style={{ fontSize: 12, color: "var(--sd-error)", fontWeight: 700 }}>Rejected Listings</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 24, marginTop: 4, color: "var(--sd-error)" }}>
              {rejectedCount}
            </strong>
          </div>
          <div className="sd-card" style={{ padding: "14px 16px" }}>
            <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Pending Docs</span>
            <strong className="sd-tabular" style={{ display: "block", fontSize: 24, marginTop: 4 }}>
              {pendingDocsCount}
            </strong>
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <Tabs
            activeId={activeAdminGroup.id}
            onChange={(groupId) => {
              const found = adminGroups.find((g) => g.id === groupId);
              if (found && !found.modules.some((m) => m.id === activeModule)) {
                setActiveModule(found.modules[0].id);
              }
            }}
            ariaLabel="Administration sections"
            items={adminGroups.map((g) => ({
              id: g.id,
              label: g.label,
              count: g.count,
            }))}
          />
        </div>

        <div className="sd-subtabs" role="tablist" aria-label={`${activeAdminGroup.label} modules`}>
          {activeAdminGroup.modules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              role="tab"
              aria-selected={activeModule === mod.id}
              className={`sd-subtab-btn ${activeModule === mod.id ? "is-active" : ""}`}
              onClick={() => setActiveModule(mod.id)}
            >
              <span>{mod.label}</span>
              {typeof mod.count === "number" && (
                <span style={{ opacity: 0.75, fontSize: 11 }}>{mod.count}</span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState title="Loading administration data…" />
        ) : apiError ? (
          <ApiErrorState
            isOffline={apiError.isOffline}
            description={apiError.message}
            onRetry={() => token && void loadAdminWorkspace(token)}
          />
        ) : null}

        {/* BUSINESS VERIFICATION */}
        {!loading && !apiError && activeModule === "verifications" && (
          <div style={{ display: "grid", gap: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div className="sd-pill-row">
                {(["PENDING", "VERIFIED", "REJECTED", "ALL"] as FilterStatus[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`sd-pill-btn ${filter === status ? "is-active" : ""}`}
                    onClick={() => setFilter(status)}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <input
                className="sd-input"
                style={{ width: "min(300px, 100%)", minHeight: 38 }}
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search business, city or owner..."
                aria-label="Filter verification queue"
              />
            </div>

            {displayedBusinesses.length > 0 ? (
              <div className="verifications-list">
                {displayedBusinesses.map((b) => {
                  const categoryText = b.subcategory?.category?.name
                    ? `${b.subcategory.category.name} → ${b.subcategory.name}`
                    : b.subcategory?.name || "Uncategorized";
                  const locationText = [b.address, b.area, b.city, b.state, b.pincode].filter(Boolean).join(", ");
                  const isWorking = actionLoadingId === b.id;

                  return (
                    <article key={b.id} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <h2 style={{ margin: 0, fontSize: 20 }}>{b.name}</h2>
                            {b.businessType && <StatusBadge variant="neutral">{b.businessType}</StatusBadge>}
                          </div>
                          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>{categoryText}</p>
                        </div>

                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          {!b.isActive && <StatusBadge variant="rejected">Inactive</StatusBadge>}
                          <StatusBadge
                            variant={
                              b.verificationStatus === "VERIFIED"
                                ? "verified"
                                : b.verificationStatus === "REJECTED"
                                ? "rejected"
                                : "pending"
                            }
                          >
                            {b.verificationStatus}
                          </StatusBadge>
                        </div>
                      </div>

                      {b.description && <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)" }}>{b.description}</p>}

                      {b.verificationStatus === "REJECTED" && b.rejectionReason && (
                        <div className="sd-state-card is-error" style={{ padding: "10px 14px" }}>
                          <strong style={{ fontSize: 12 }}>Rejection Reason: {b.rejectionReason}</strong>
                        </div>
                      )}

                      <div className="sd-grid-3" style={{ fontSize: 13 }}>
                        <div>
                          <strong style={{ display: "block", fontSize: 11, color: "var(--sd-muted)", textTransform: "uppercase" }}>Location & Branches</strong>
                          <span>{locationText} ({b.branches?.length || 1} branch{(b.branches?.length || 1) === 1 ? "" : "es"})</span>
                        </div>
                        <div>
                          <strong style={{ display: "block", fontSize: 11, color: "var(--sd-muted)", textTransform: "uppercase" }}>Contact & Licences</strong>
                          <span>{b.phone || "No phone"} · {b.gstNumber ? `GST: ${b.gstNumber}` : "No GST"}</span>
                        </div>
                        <div>
                          <strong style={{ display: "block", fontSize: 11, color: "var(--sd-muted)", textTransform: "uppercase" }}>Owner Account</strong>
                          <span>{b.owner?.fullName || "Owner"} ({b.owner?.email || "N/A"})</span>
                        </div>
                      </div>

                      {b.documents && b.documents.length > 0 && (
                        <div>
                          <strong style={{ fontSize: 11, color: "var(--sd-muted)", textTransform: "uppercase", display: "block", marginBottom: 6 }}>
                            Submitted Documents ({b.documents.length})
                          </strong>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {b.documents.map((d) => (
                              <a
                                key={d.id}
                                href={resolveMediaUrl(d.fileUrl) || d.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sd-btn sd-btn-secondary sd-btn-sm"
                              >
                                📄 {d.title} ({d.status})
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {b.photos && b.photos.length > 0 && (
                        <div>
                          <strong style={{ fontSize: 11, color: "var(--sd-muted)", textTransform: "uppercase", display: "block", marginBottom: 6 }}>
                            Submitted Photos ({b.photos.length})
                          </strong>
                          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                            {b.photos.map((photo, idx) => {
                              const resolved = resolveMediaUrl(photo.url) || photo.url;
                              return (
                                <a
                                  key={photo.id || idx}
                                  href={resolved}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    display: "block",
                                    width: 84,
                                    height: 64,
                                    borderRadius: 10,
                                    overflow: "hidden",
                                    border: photo.isPrimary ? "2px solid var(--sd-forest)" : "1px solid var(--sd-border)",
                                    flexShrink: 0,
                                  }}
                                >
                                  <img src={resolved} alt={`Photo ${idx + 1}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                </a>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, paddingTop: 10, borderTop: "1px solid var(--sd-border)" }}>
                        <Link href={`/business/${b.id}`} target="_blank" className="sd-btn sd-btn-secondary sd-btn-sm">
                          Preview Profile ↗
                        </Link>

                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {b.verificationStatus !== "VERIFIED" && (
                            <button
                              type="button"
                              className="sd-btn sd-btn-forest sd-btn-sm"
                              disabled={isWorking}
                              onClick={() => void executeVerify(b, "VERIFIED")}
                            >
                              {isWorking ? "Updating…" : "✓ Approve & Verify"}
                            </button>
                          )}
                          {b.verificationStatus !== "REJECTED" && (
                            <button
                              type="button"
                              className="sd-btn sd-btn-danger sd-btn-sm"
                              disabled={isWorking}
                              onClick={() => {
                                setRejectionReason(b.rejectionReason || "");
                                setPendingConfirm({ type: "REJECT", business: b });
                              }}
                            >
                              ✕ Reject
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="sd-state-card">
                <h3>No listings found</h3>
                <p>No business submissions matched filter "{filter}".</p>
              </div>
            )}
          </div>
        )}

        {/* LIVE DOCUMENT REVIEW */}
        {!loading && !apiError && activeModule === "documents" && (
          <DataTable
            rowKey={(r) => r.id}
            rows={documents}
            emptyText="No merchant verification documents uploaded yet."
            columns={[
              {
                key: "business",
                header: "Business",
                render: (d) => <strong>{d.business?.name || d.businessId.slice(0, 8)}</strong>,
              },
              {
                key: "doc",
                header: "Document",
                render: (d) => (
                  <div>
                    <a
                      href={resolveMediaUrl(d.fileUrl) || d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontWeight: 700, color: "var(--sd-olive)" }}
                    >
                      {d.title} ↗
                    </a>
                    <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      {d.documentType} {d.documentNumber ? `· #${d.documentNumber}` : ""}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (d) => (
                  <StatusBadge
                    variant={
                      d.status === "VERIFIED" ? "verified" : d.status === "REJECTED" ? "rejected" : "pending"
                    }
                  >
                    {d.status}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "Review",
                render: (d) => (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {d.status !== "VERIFIED" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-forest sd-btn-sm"
                        disabled={actionLoadingId === d.id}
                        onClick={() => void handleReviewDocument(d, "VERIFIED")}
                      >
                        Approve
                      </button>
                    )}
                    {d.status !== "REJECTED" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-danger sd-btn-sm"
                        disabled={actionLoadingId === d.id}
                        onClick={() => void handleReviewDocument(d, "REJECTED")}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}

        {/* LIVE CATEGORY MANAGEMENT */}
        {!loading && !apiError && activeModule === "categories" && (
          <div style={{ display: "grid", gap: 20 }}>
            {catToast && (
              <div className="sd-state-card is-info" role="status" style={{ padding: "12px 16px" }}>
                <strong>✓ {catToast}</strong>
              </div>
            )}

            <div className="sd-grid-2">
              <form onSubmit={handleCreateCategory} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Category</h2>
                <input
                  className="sd-input"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name (e.g. Coaching Centres)"
                  required
                />
                <input
                  className="sd-input"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  placeholder="Optional emoji/icon (e.g. 📚)"
                />
                <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm">
                  Create Category
                </button>
              </form>

              <form onSubmit={handleCreateSubcategory} className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Add Subcategory</h2>
                <select
                  className="sd-select"
                  value={newSubCatId}
                  onChange={(e) => setNewSubCatId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  className="sd-input"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                  placeholder="Subcategory name (e.g. Tuition Classes)"
                  required
                />
                <button type="submit" className="sd-btn sd-btn-forest sd-btn-sm">
                  Add Subcategory
                </button>
              </form>
            </div>

            <div className="sd-grid-3">
              {categories.map((c) => (
                <div key={c.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 8 }}>
                  <strong>{c.icon || "🏷️"} {c.name}</strong>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {c.subcategories.map((s) => (
                      <span key={s.id} className="sd-badge sd-badge-neutral">{s.name}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LISTING MODERATION */}
        {!loading && !apiError && activeModule === "moderation" && (
          <DataTable
            rowKey={(r) => r.id}
            rows={businesses}
            columns={[
              { key: "name", header: "Business", render: (r) => <strong>{r.name}</strong> },
              { key: "city", header: "City", render: (r) => r.city || "—" },
              { key: "status", header: "Verification", render: (r) => <StatusBadge variant={r.verificationStatus === "VERIFIED" ? "verified" : r.verificationStatus === "REJECTED" ? "rejected" : "pending"}>{r.verificationStatus}</StatusBadge> },
              { key: "active", header: "Visibility", render: (r) => <StatusBadge variant={r.isActive ? "success" : "error"}>{r.isActive ? "Active" : "Deactivated"}</StatusBadge> },
              {
                key: "actions",
                header: "Moderation",
                render: (r) =>
                  r.isActive ? (
                    <button
                      type="button"
                      className="sd-btn sd-btn-danger sd-btn-sm"
                      onClick={() => setPendingConfirm({ type: "DEACTIVATE", business: r })}
                    >
                      Deactivate
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>Deactivated</span>
                  ),
              },
            ]}
          />
        )}

        {/* MERCHANT MANAGEMENT */}
        {!loading && !apiError && activeModule === "merchants" && (
          <DataTable
            rowKey={(r) => r.id}
            rows={uniqueMerchants}
            emptyText="No merchant owners found yet."
            columns={[
              { key: "name", header: "Merchant Name", render: (r) => <strong>{r.fullName}</strong> },
              { key: "email", header: "Email", render: (r) => r.email },
              { key: "count", header: "Managed Listings", render: (r) => <span className="sd-tabular">{r.count}</span> },
            ]}
          />
        )}

        {/* OVERVIEW / ANALYTICS */}
        {!loading && !apiError && (activeModule === "overview" || activeModule === "analytics") && (
          <div className="sd-card" style={{ padding: 24, display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Genuine Directory Totals</h2>
            <p style={{ margin: 0, color: "var(--sd-muted)", fontSize: 14 }}>
              Live PostgreSQL snapshot across {businesses.length} registered business entities ({verifiedCount} verified, {pendingCount} pending, {rejectedCount} rejected) and {categories.length} category verticals.
            </p>
          </div>
        )}

        {/* LIVE POSTGRESQL AUDIT HISTORY */}
        {activeModule === "audit" && (
          <DataTable
            rowKey={(r) => r.id}
            rows={auditLogs}
            emptyText="No administrative or security audit events recorded yet."
            columns={[
              { key: "action", header: "Event", render: (r) => <StatusBadge variant="info">{r.action}</StatusBadge> },
              { key: "actor", header: "Actor", render: (r) => r.actor ? `${r.actor.fullName} (${r.actor.email})` : "System" },
              { key: "target", header: "Target", render: (r) => `${r.targetType}${r.targetId ? ` #${r.targetId.slice(0, 8)}` : ""}` },
              { key: "at", header: "Timestamp", render: (r) => new Date(r.createdAt).toLocaleString() },
            ]}
          />
        )}

        {/* LIVE REPORTED REVIEWS & LISTINGS MODERATION */}
        {!loading && !apiError && activeModule === "reviews" && (
          <DataTable
            rowKey={(r) => r.id}
            rows={reports}
            emptyText="No flagged business or review reports pending."
            columns={[
              { key: "type", header: "Target", render: (r) => <StatusBadge variant="neutral">{r.targetType}</StatusBadge> },
              {
                key: "subject",
                header: "Details & Reason",
                render: (r) => (
                  <div>
                    <strong>{r.reason}</strong>
                    <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      {r.business?.name ? `${r.business.name} · ` : ""}
                      {r.review?.comment || r.details || "—"}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (r) => (
                  <StatusBadge variant={r.status === "RESOLVED" ? "verified" : r.status === "DISMISSED" ? "neutral" : "pending"}>
                    {r.status}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "Moderation",
                render: (r) => (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {r.targetType === "REVIEW" && !r.review?.isHidden && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-danger sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await resolveAdminReport(r.id, { status: "RESOLVED", hideReview: true, adminNotes: "Review hidden by Admin" }, token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Hide Review & Resolve
                      </button>
                    )}
                    {r.status === "OPEN" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-secondary sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await resolveAdminReport(r.id, { status: "DISMISSED", adminNotes: "Reviewed and dismissed" }, token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Dismiss
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}

        {/* REAL CAMPAIGN APPROVALS QUEUE (STAGE F) */}
        {!loading && !apiError && activeModule === "campaigns" && (
          <DataTable
            rows={campaigns}
            rowKey={(c) => c.id}
            emptyText="No promotion campaigns submitted yet. Merchant marketing campaigns appear here."
            columns={[
              {
                key: "title",
                header: "Campaign",
                render: (c) => (
                  <div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <strong>{c.title}</strong>
                      {c.isSponsored && <StatusBadge variant="info">Sponsored</StatusBadge>}
                      {c.couponCode && <span className="sd-badge sd-badge-neutral sd-mono">{c.couponCode}</span>}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--sd-muted)", marginTop: 2 }}>
                      {c.business?.name} · {c.targetLocality}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (c) => (
                  <StatusBadge
                    variant={
                      c.status === "ACTIVE" || c.status === "APPROVED"
                        ? "verified"
                        : c.status === "REJECTED"
                          ? "rejected"
                          : "pending"
                    }
                  >
                    {c.status}
                  </StatusBadge>
                ),
              },
              {
                key: "stats",
                header: "Claims / Redeemed",
                render: (c) => (
                  <span className="sd-tabular" style={{ fontSize: 13 }}>
                    {c._count?.claims || 0} / {c._count?.redemptions || 0}
                  </span>
                ),
              },
              {
                key: "actions",
                header: "Moderation",
                render: (c) => (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {(c.status === "PENDING_APPROVAL" || c.status === "SUBMITTED" || c.status === "DRAFT") && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-lime sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await updateCampaignStatus(c.id, { status: "ACTIVE", reviewerNotes: "Approved by Admin" }, token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Approve & Activate
                      </button>
                    )}
                    {c.status !== "REJECTED" && c.status !== "COMPLETED" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-danger sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await updateCampaignStatus(c.id, { status: "REJECTED", reviewerNotes: "Rejected during moderation" }, token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}

        {/* REAL SUPPLIER VERIFICATION QUEUE (STAGE G) */}
        {!loading && !apiError && activeModule === "suppliers" && (
          <DataTable
            rows={suppliers}
            rowKey={(s) => s.id}
            emptyText="No wholesale supplier profiles submitted yet."
            columns={[
              {
                key: "business",
                header: "Supplier Business",
                render: (s) => (
                  <div>
                    <strong>{s.business.name}</strong>
                    <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      {s.business.area}, {s.business.city} · GSTIN: {s.gstNumber || s.business.gstNumber || "Not provided"}
                    </div>
                  </div>
                ),
              },
              {
                key: "terms",
                header: "Coverage & Terms",
                render: (s) => (
                  <div style={{ fontSize: 12 }}>
                    <div>{s.deliveryCoverage}</div>
                    <div style={{ color: "var(--sd-muted)" }}>{s.tradeTerms}</div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (s) => (
                  <StatusBadge
                    variant={
                      s.verificationStatus === "VERIFIED"
                        ? "verified"
                        : s.verificationStatus === "REJECTED"
                          ? "rejected"
                          : "pending"
                    }
                  >
                    {s.verificationStatus}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "Approval",
                render: (s) => (
                  <div style={{ display: "flex", gap: 6 }}>
                    {s.verificationStatus !== "VERIFIED" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-lime sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await verifyAdminSupplier(s.businessId, "VERIFIED", token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Approve Supplier
                      </button>
                    )}
                    {s.verificationStatus !== "REJECTED" && (
                      <button
                        type="button"
                        className="sd-btn sd-btn-danger sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await verifyAdminSupplier(s.businessId, "REJECTED", token);
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Reject
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}

        {/* REAL TRADE DISPUTES QUEUE (STAGE G) */}
        {!loading && !apiError && activeModule === "disputes" && (
          <DataTable
            rows={disputes}
            rowKey={(d) => d.id}
            emptyText="No wholesale or consumer trade disputes logged."
            columns={[
              {
                key: "reason",
                header: "Dispute",
                render: (d) => (
                  <div>
                    <strong>{d.reason}</strong>
                    <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                      {d.wholesaleOrder?.poNumber ? `PO #${d.wholesaleOrder.poNumber} · ` : ""}
                      Raised by: {d.raisedBy?.fullName || "User"}
                    </div>
                    <div style={{ fontSize: 12, marginTop: 2 }}>{d.details}</div>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (d) => (
                  <StatusBadge
                    variant={
                      d.status === "RESOLVED" || d.status === "CLOSED" ? "verified" : "pending"
                    }
                  >
                    {d.status}
                  </StatusBadge>
                ),
              },
              {
                key: "actions",
                header: "Resolution",
                render: (d) =>
                  d.status !== "RESOLVED" && d.status !== "CLOSED" ? (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="sd-btn sd-btn-lime sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await resolveAdminDispute(
                            d.id,
                            { status: "RESOLVED", resolutionNote: "Resolved cleanly by SahiDukkaan Admin." },
                            token
                          );
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        className="sd-btn sd-btn-secondary sd-btn-sm"
                        onClick={async () => {
                          if (!token) return;
                          await resolveAdminDispute(
                            d.id,
                            { status: "CLOSED", resolutionNote: "Closed without action." },
                            token
                          );
                          await loadAdminWorkspace(token);
                        }}
                      >
                        Close
                      </button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>{d.resolutionNote || "Done"}</span>
                  ),
              },
            ]}
          />
        )}

        {/* REAL DELIVERY FLEET & PARTNER VERIFICATION (STAGE H) */}
        {!loading && !apiError && activeModule === "delivery" && (
          <div style={{ display: "grid", gap: 22 }}>
            <section style={{ display: "grid", gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Delivery Partner Applications ({deliveryOverview.partners.length})</h2>
              <DataTable
                rows={deliveryOverview.partners}
                rowKey={(p) => p.id}
                emptyText="No delivery partners registered yet."
                columns={[
                  {
                    key: "partner",
                    header: "Partner",
                    render: (p) => (
                      <div>
                        <strong>{p.user?.fullName || "Partner"}</strong>
                        <div style={{ fontSize: 12, color: "var(--sd-muted)" }}>
                          {p.user?.email} · {p.operatingCity} · {p.vehicleType} {p.vehicleNumber ? `(${p.vehicleNumber})` : ""}
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "status",
                    header: "Verification",
                    render: (p) => (
                      <StatusBadge
                        variant={
                          p.verificationStatus === "VERIFIED"
                            ? "verified"
                            : p.verificationStatus === "REJECTED"
                              ? "rejected"
                              : "pending"
                        }
                      >
                        {p.verificationStatus}
                      </StatusBadge>
                    ),
                  },
                  {
                    key: "stats",
                    header: "Assignments / Issues",
                    render: (p) => (
                      <span className="sd-tabular" style={{ fontSize: 13 }}>
                        {p._count?.assignments || 0} / {p._count?.issues || 0}
                      </span>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Approve",
                    render: (p) => (
                      <div style={{ display: "flex", gap: 6 }}>
                        {p.verificationStatus !== "VERIFIED" && (
                          <button
                            type="button"
                            className="sd-btn sd-btn-lime sd-btn-sm"
                            onClick={async () => {
                              if (!token) return;
                              await verifyAdminDeliveryPartner(p.id, "VERIFIED", token);
                              await loadAdminWorkspace(token);
                            }}
                          >
                            Approve Partner
                          </button>
                        )}
                        {p.verificationStatus !== "REJECTED" && (
                          <button
                            type="button"
                            className="sd-btn sd-btn-danger sd-btn-sm"
                            onClick={async () => {
                              if (!token) return;
                              await verifyAdminDeliveryPartner(p.id, "REJECTED", token);
                              await loadAdminWorkspace(token);
                            }}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
            </section>

            <section style={{ display: "grid", gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Active & Recent Delivery Assignments ({deliveryOverview.assignments.length})</h2>
              <DataTable
                rows={deliveryOverview.assignments}
                rowKey={(a) => a.id}
                emptyText="No delivery assignments dispatched yet."
                columns={[
                  { key: "biz", header: "Merchant Pickup", render: (a) => a.business?.name || "Merchant" },
                  { key: "rider", header: "Assigned Rider", render: (a) => a.partner?.user?.fullName || "Unassigned Pool" },
                  { key: "status", header: "Status", render: (a) => <StatusBadge variant={a.status === "DELIVERED" ? "verified" : "info"}>{a.status}</StatusBadge> },
                  { key: "pod", header: "POD Note", render: (a) => a.proofOfDeliveryNote || "—" },
                ]}
              />
            </section>
          </div>
        )}

        {/* ADMIN USER & MULTI-ROLE GOVERNANCE */}
        {activeModule === "users" && (
          <section style={{ display: "grid", gap: 16 }}>
            <div className="sd-card" style={{ padding: 20, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20 }}>Users & Multi-Role Governance ({adminUsers.length})</h2>
                <p style={{ margin: "4px 0 0", color: "var(--sd-muted)", fontSize: 13 }}>
                  Grant or revoke OWNER, SUPPLIER, DELIVERY_PARTNER, or ADMIN roles without creating duplicate accounts.
                </p>
              </div>
              <form
                style={{ display: "flex", gap: 8 }}
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token) return;
                  try {
                    const list = await getAdminUsers(token, userSearch);
                    setAdminUsers(list);
                  } catch (err) {
                    alert(err instanceof Error ? err.message : "Failed to search users");
                  }
                }}
              >
                <input
                  type="search"
                  className="sd-input"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, city..."
                  aria-label="Search platform users"
                  style={{ minWidth: 220 }}
                />
                <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm">
                  Search
                </button>
              </form>
            </div>

            <DataTable
              rows={adminUsers}
              rowKey={(u) => u.id}
              emptyText="No user accounts found."
              columns={[
                {
                  key: "user",
                  header: "User Identity",
                  render: (u) => (
                    <div style={{ display: "grid", gap: 2 }}>
                      <strong>{u.fullName}</strong>
                      <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>{u.email}</span>
                      {u.city && <span style={{ fontSize: 11, color: "var(--sd-olive)" }}>{u.city}</span>}
                    </div>
                  ),
                },
                {
                  key: "roles",
                  header: "Authorized Roles",
                  render: (u) => {
                    const availableRoles: Array<"USER" | "OWNER" | "SUPPLIER" | "DELIVERY_PARTNER" | "ADMIN"> = [
                      "USER",
                      "OWNER",
                      "SUPPLIER",
                      "DELIVERY_PARTNER",
                      "ADMIN",
                    ];
                    return (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {availableRoles.map((r) => {
                          const has = u.roles?.includes(r);
                          return (
                            <label
                              key={r}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: 11,
                                fontWeight: 700,
                                padding: "3px 8px",
                                borderRadius: 999,
                                border: "1px solid var(--sd-border)",
                                background: has ? "var(--sd-soft-lime)" : "var(--sd-surface)",
                                cursor: actionLoadingId === u.id ? "wait" : "pointer",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(has)}
                                disabled={actionLoadingId === u.id}
                                onChange={async () => {
                                  if (!token) return;
                                  const nextRoles = has
                                    ? u.roles.filter((x) => x !== r)
                                    : [...(u.roles || []), r];
                                  if (nextRoles.length === 0) return;
                                  setActionLoadingId(u.id);
                                  try {
                                    const updated = await governAdminUser(
                                      u.id,
                                      {
                                        roles: nextRoles as Array<"USER" | "OWNER" | "ADMIN" | "SUPPLIER" | "DELIVERY_PARTNER">,
                                      },
                                      token
                                    );
                                    setAdminUsers((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
                                    await refreshAuditLogs(token);
                                  } catch (err) {
                                    alert(err instanceof Error ? err.message : "Failed to update user roles");
                                  } finally {
                                    setActionLoadingId(null);
                                  }
                                }}
                              />
                              <span>{r}</span>
                            </label>
                          );
                        })}
                      </div>
                    );
                  },
                },
                {
                  key: "activity",
                  header: "Records",
                  render: (u) => (
                    <span className="sd-tabular" style={{ fontSize: 12 }}>
                      {u._count?.businesses ?? 0} biz · {u._count?.consumerOrders ?? 0} orders
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (u) => (
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <StatusBadge variant={u.isActive ? "verified" : "rejected"}>
                        {u.isActive ? "ACTIVE" : "SUSPENDED"}
                      </StatusBadge>
                      <button
                        type="button"
                        className="sd-btn sd-btn-secondary sd-btn-sm"
                        disabled={actionLoadingId === u.id}
                        onClick={async () => {
                          if (!token) return;
                          setActionLoadingId(u.id);
                          try {
                            const updated = await governAdminUser(u.id, { isActive: !u.isActive }, token);
                            setAdminUsers((prev) => prev.map((item) => (item.id === u.id ? updated : item)));
                            await refreshAuditLogs(token);
                          } catch (err) {
                            alert(err instanceof Error ? err.message : "Failed to toggle user status");
                          } finally {
                            setActionLoadingId(null);
                          }
                        }}
                      >
                        {u.isActive ? "Suspend" : "Reinstate"}
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </section>
        )}
      </div>

      {pendingConfirm && (
        <div
          className="sd-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setPendingConfirm(null)}
        >
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="sd-modal-head">
              <h2>{pendingConfirm.type === "DEACTIVATE" ? "Deactivate listing?" : "Reject business verification"}</h2>
              <button type="button" className="sd-modal-close" onClick={() => setPendingConfirm(null)}>×</button>
            </div>

            <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--sd-muted)" }}>
              {pendingConfirm.type === "DEACTIVATE"
                ? `Deactivate "${pendingConfirm.business.name}"? This hides the business from public search.`
                : `Mark "${pendingConfirm.business.name}" as REJECTED and explain why so the merchant can remediate.`}
            </p>

            {pendingConfirm.type === "REJECT" && (
              <div className="sd-field" style={{ marginBottom: 16 }}>
                <label htmlFor="admin-rejection-reason">Rejection Reason</label>
                <textarea
                  id="admin-rejection-reason"
                  className="sd-textarea"
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Storefront address unclear or missing GST/FSSAI document."
                />
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setPendingConfirm(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="sd-btn sd-btn-danger sd-btn-sm"
                disabled={Boolean(actionLoadingId)}
                onClick={() => {
                  if (pendingConfirm.type === "REJECT") {
                    void executeVerify(
                      pendingConfirm.business,
                      "REJECTED",
                      rejectionReason.trim() || "Did not meet verification requirements"
                    );
                  } else {
                    void executeDeactivate(pendingConfirm.business);
                  }
                }}
              >
                {actionLoadingId
                  ? "Saving…"
                  : pendingConfirm.type === "DEACTIVATE"
                  ? "Deactivate Listing"
                  : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
