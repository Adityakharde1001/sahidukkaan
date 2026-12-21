"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  addBusinessMember,
  ApiError,
  createBusinessBranch,
  deactivateBusiness,
  deleteBusinessBranch,
  deleteVerificationDocument,
  getBusinessEnquiries,
  getMyBusinesses,
  removeBusinessMember,
  replyBusinessEnquiry,
  replyToReview,
  updateBusiness,
  updateBusinessBranch,
  uploadVerificationDocument,
} from "@/lib/api";
import { getStoredAuth, type AuthUser } from "@/lib/auth";
import type { Business, BusinessEnquiry, DocumentType } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";
import RatingBadge from "@/components/ui/RatingBadge";
import BusinessPhotoManager from "@/components/business/BusinessPhotoManager";
import MerchantCatalogueTab from "@/components/merchant/MerchantCatalogueTab";
import MerchantOrdersTab from "@/components/merchant/MerchantOrdersTab";
import MerchantAnalyticsTab from "@/components/merchant/MerchantAnalyticsTab";
import MerchantSettingsTab from "@/components/merchant/MerchantSettingsTab";
import MerchantPromotionsTab from "@/components/merchant/MerchantPromotionsTab";
import { ApiErrorState, EmptyState, LoadingState } from "@/components/ui/StateCards";
import { ConfirmDialog, DataTable, Tabs } from "@/components/ui/WorkspaceControls";

type MerchantTab =
  | "overview"
  | "business"
  | "branches"
  | "documents"
  | "catalogue"
  | "orders"
  | "enquiries"
  | "reviews"
  | "promotions"
  | "analytics"
  | "team"
  | "settings";

export default function MerchantDashboardPage() {
  const [mounted, setMounted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<MerchantTab>("overview");
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<{ isOffline: boolean; message: string } | null>(null);

  // Edit profile modal state
  const [editingBusiness, setEditingBusiness] = useState<Business | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [toast, setToast] = useState("");

  // Branch creation form state
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [branchArea, setBranchArea] = useState("");
  const [branchCity, setBranchCity] = useState("Shrirampur");
  const [branchState, setBranchState] = useState("Maharashtra");
  const [branchPincode, setBranchPincode] = useState("");
  const [branchPhone, setBranchPhone] = useState("");
  const [savingBranch, setSavingBranch] = useState(false);

  // Document upload form state
  const [docType, setDocType] = useState<DocumentType>("GST_CERTIFICATE");
  const [docTitle, setDocTitle] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Team invite form state
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<"MANAGER" | "STAFF" | "CHEF" | "ACCOUNTANT">("STAFF");
  const [savingMember, setSavingMember] = useState(false);

  // Photo manager & deactivate confirmation
  const [photoModalBusiness, setPhotoModalBusiness] = useState<Business | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Business | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  // Enquiries & Review reply state (Stage C)
  const [enquiries, setEnquiries] = useState<BusinessEnquiry[]>([]);
  const [enqReplyDrafts, setEnqReplyDrafts] = useState<Record<string, string>>({});
  const [revReplyDrafts, setRevReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const auth = getStoredAuth();
    setToken(auth.token);
    setUser(auth.user);

    if (auth.token) {
      void loadOwnedBusinesses(auth.token);
    } else {
      setLoading(false);
    }
  }, []);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function loadEnquiriesForBusiness(bizId: string, authToken: string) {
    try {
      const list = await getBusinessEnquiries(bizId, authToken);
      setEnquiries(list);
    } catch {
      setEnquiries([]);
    }
  }

  async function loadOwnedBusinesses(authToken: string) {
    setLoading(true);
    setApiError(null);
    try {
      const owned = await getMyBusinesses(authToken);
      setBusinesses(owned);
      if (owned.length > 0) {
        const nextId =
          selectedBusinessId && owned.some((b) => b.id === selectedBusinessId)
            ? selectedBusinessId
            : owned[0].id;
        setSelectedBusinessId(nextId);
        await loadEnquiriesForBusiness(nextId, authToken);
      }
    } catch (err) {
      setApiError({
        isOffline: err instanceof ApiError && err.isNetworkError,
        message: err instanceof Error ? err.message : "Failed to load merchant listings.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token && selectedBusinessId) {
      void loadEnquiriesForBusiness(selectedBusinessId, token);
    }
  }, [selectedBusinessId, token]);

  const selectedBusiness = useMemo(
    () => businesses.find((b) => b.id === selectedBusinessId) || businesses[0] || null,
    [businesses, selectedBusinessId]
  );

  function startEditing(b: Business) {
    setEditingBusiness(b);
    setEditName(b.name);
    setEditDesc(b.description || "");
    setEditAddress(b.address);
    setEditArea(b.area || "");
    setEditCity(b.city || "");
    setEditPhone(b.phone || "");
    setEditEmail(b.email || "");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingBusiness || !token) return;
    setSavingEdit(true);
    try {
      const updated = await updateBusiness(
        editingBusiness.id,
        {
          name: editName.trim(),
          description: editDesc.trim() || undefined,
          address: editAddress.trim(),
          area: editArea.trim(),
          city: editCity.trim(),
          phone: editPhone.trim() || undefined,
          email: editEmail.trim() || undefined,
        },
        token
      );
      setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
      setEditingBusiness(null);
      notify("Business profile updated in PostgreSQL.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDeactivate() {
    if (!confirmDeactivate || !token) return;
    setDeactivating(true);
    try {
      await deactivateBusiness(confirmDeactivate.id, token);
      setBusinesses((prev) => prev.filter((b) => b.id !== confirmDeactivate.id));
      setConfirmDeactivate(null);
      notify("Listing deactivated via soft-delete.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to deactivate listing.");
    } finally {
      setDeactivating(false);
    }
  }

  async function handleCreateBranch(e: FormEvent) {
    e.preventDefault();
    if (!token || !selectedBusiness) return;
    setSavingBranch(true);
    try {
      await createBusinessBranch(
        selectedBusiness.id,
        {
          name: branchName.trim(),
          address: branchAddress.trim(),
          area: branchArea.trim(),
          city: branchCity.trim(),
          state: branchState.trim(),
          pincode: branchPincode.trim(),
          phone: branchPhone.trim() || undefined,
        },
        token
      );
      setBranchName("");
      setBranchAddress("");
      setBranchArea("");
      setBranchPincode("");
      setBranchPhone("");
      await loadOwnedBusinesses(token);
      notify("New branch added to canonical business.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add branch.");
    } finally {
      setSavingBranch(false);
    }
  }

  async function handleUploadDocument(e: FormEvent) {
    e.preventDefault();
    if (!token || !selectedBusiness || !docFile) return;
    setUploadingDoc(true);
    try {
      await uploadVerificationDocument(
        selectedBusiness.id,
        docFile,
        {
          documentType: docType,
          title: docTitle.trim() || docType.replace(/_/g, " "),
          documentNumber: docNumber.trim() || undefined,
        },
        token
      );
      setDocTitle("");
      setDocNumber("");
      setDocFile(null);
      await loadOwnedBusinesses(token);
      notify("Verification document submitted for Admin review.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to upload document.");
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleInviteMember(e: FormEvent) {
    e.preventDefault();
    if (!token || !selectedBusiness || !memberEmail.trim()) return;
    setSavingMember(true);
    try {
      await addBusinessMember(
        selectedBusiness.id,
        {
          email: memberEmail.trim(),
          memberRole,
          canManageCatalogue: memberRole === "MANAGER" || memberRole === "CHEF",
          canManageOrders: true,
          canManagePromotions: memberRole === "MANAGER",
        },
        token
      );
      setMemberEmail("");
      await loadOwnedBusinesses(token);
      notify("Authorised team member added.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add team member.");
    } finally {
      setSavingMember(false);
    }
  }

  const verifiedCount = useMemo(() => businesses.filter((b) => b.verificationStatus === "VERIFIED").length, [businesses]);
  const pendingCount = useMemo(() => businesses.filter((b) => b.verificationStatus === "PENDING").length, [businesses]);
  const totalReviews = useMemo(() => businesses.reduce((acc, b) => acc + (b.reviewCount || 0), 0), [businesses]);

  if (!mounted) return null;

  if (!user || !token) {
    return (
      <main className="sd-page">
        <div className="sd-container" style={{ maxWidth: 720 }}>
          <div className="sd-state-card">
            <h3>Sign in to open the Merchant Workspace</h3>
            <p>
              Manage your businesses, branches, verification documents, storefront photos, team members, and customer reviews using one unified SahiDukkaan account.
            </p>
            <div className="sd-state-actions">
              <Link href="/login" className="sd-btn sd-btn-forest">Log in</Link>
              <Link href="/signup" className="sd-btn sd-btn-lime">Create Account</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const merchantGroups: Array<{
    id: string;
    label: string;
    tabs: Array<{ id: MerchantTab; label: string; count?: number }>;
  }> = [
    {
      id: "overview",
      label: "Overview",
      tabs: [{ id: "overview", label: "Overview" }],
    },
    {
      id: "storefront",
      label: "Storefront",
      tabs: [
        { id: "business", label: "My Businesses", count: businesses.length },
        { id: "branches", label: "Branches", count: selectedBusiness?.branches?.length || 0 },
        { id: "catalogue", label: "Catalogue" },
        { id: "settings", label: "Settings" },
      ],
    },
    {
      id: "commerce",
      label: "Orders & Enquiries",
      tabs: [
        { id: "orders", label: "Orders" },
        { id: "enquiries", label: "Enquiries" },
      ],
    },
    {
      id: "growth",
      label: "Reviews & Marketing",
      tabs: [
        { id: "reviews", label: "Reviews", count: totalReviews },
        { id: "promotions", label: "Promotions" },
        { id: "analytics", label: "Analytics" },
      ],
    },
    {
      id: "compliance",
      label: "Docs & Team",
      tabs: [
        { id: "documents", label: "Verification Docs", count: selectedBusiness?.documents?.length || 0 },
        { id: "team", label: "Team & Staff", count: selectedBusiness?.members?.length || 0 },
      ],
    },
  ];

  const activeMerchantGroup =
    merchantGroups.find((g) => g.tabs.some((t) => t.id === activeTab)) || merchantGroups[0];

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Merchant Hub</h1>
            <p>{user.fullName} · Manage listings, orders, enquiries, and campaigns.</p>
          </div>
          <Link href="/business/new" className="sd-btn sd-btn-lime sd-btn-sm">
            + List Business
          </Link>
        </header>

        {businesses.length > 1 && (
          <div style={{ marginBottom: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 13 }}>Business:</strong>
            <select
              className="sd-select"
              style={{ width: "auto", minWidth: 240, minHeight: 36 }}
              value={selectedBusiness?.id || ""}
              onChange={(e) => setSelectedBusinessId(e.target.value)}
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.verificationStatus})
                </option>
              ))}
            </select>
          </div>
        )}

        {toast && (
          <div className="sd-state-card is-info" role="status" style={{ padding: "10px 14px", marginBottom: 16 }}>
            <strong style={{ fontSize: 13 }}>✓ {toast}</strong>
          </div>
        )}

        <div style={{ marginBottom: activeMerchantGroup.tabs.length > 1 ? 8 : 20 }}>
          <Tabs
            activeId={activeMerchantGroup.id}
            onChange={(groupId) => {
              const found = merchantGroups.find((g) => g.id === groupId);
              if (found && !found.tabs.some((t) => t.id === activeTab)) {
                setActiveTab(found.tabs[0].id);
              }
            }}
            ariaLabel="Merchant dashboard sections"
            items={merchantGroups.map((g) => ({
              id: g.id,
              label: g.label,
              count: g.id === "storefront" ? businesses.length : g.id === "growth" ? totalReviews : undefined,
            }))}
          />
        </div>

        {activeMerchantGroup.tabs.length > 1 && (
          <div className="sd-subtabs" role="tablist" aria-label={`${activeMerchantGroup.label} options`}>
            {activeMerchantGroup.tabs.map((sub) => (
              <button
                key={sub.id}
                type="button"
                role="tab"
                aria-selected={activeTab === sub.id}
                className={`sd-subtab-btn ${activeTab === sub.id ? "is-active" : ""}`}
                onClick={() => setActiveTab(sub.id)}
              >
                <span>{sub.label}</span>
                {typeof sub.count === "number" && (
                  <span style={{ opacity: 0.75, fontSize: 11 }}>{sub.count}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <LoadingState title="Loading your merchant listings…" description="Fetching owned & delegated businesses directly from PostgreSQL." />
        ) : apiError ? (
          <ApiErrorState
            isOffline={apiError.isOffline}
            description={apiError.message}
            onRetry={() => token && void loadOwnedBusinesses(token)}
          />
        ) : null}

        {/* OVERVIEW */}
        {!loading && !apiError && activeTab === "overview" && (
          <div style={{ display: "grid", gap: 24 }}>
            <div className="sd-grid-4">
              <div className="sd-card" style={{ padding: 20 }}>
                <span style={{ fontSize: 12, color: "var(--sd-muted)", fontWeight: 700 }}>Managed Businesses</span>
                <strong className="sd-tabular" style={{ display: "block", fontSize: 30, marginTop: 6 }}>{businesses.length}</strong>
              </div>
              <div className="sd-card" style={{ padding: 20 }}>
                <span style={{ fontSize: 12, color: "var(--sd-success)", fontWeight: 700 }}>Verified Listings</span>
                <strong className="sd-tabular" style={{ display: "block", fontSize: 30, marginTop: 6, color: "var(--sd-success)" }}>{verifiedCount}</strong>
              </div>
              <div className="sd-card" style={{ padding: 20 }}>
                <span style={{ fontSize: 12, color: "var(--sd-warning)", fontWeight: 700 }}>Pending Verification</span>
                <strong className="sd-tabular" style={{ display: "block", fontSize: 30, marginTop: 6, color: "#9e630b" }}>{pendingCount}</strong>
              </div>
              <div className="sd-card" style={{ padding: 20 }}>
                <span style={{ fontSize: 12, color: "var(--sd-forest)", fontWeight: 700 }}>Customer Reviews</span>
                <strong className="sd-tabular" style={{ display: "block", fontSize: 30, marginTop: 6, color: "var(--sd-forest)" }}>{totalReviews}</strong>
              </div>
            </div>

            {businesses.length === 0 ? (
              <EmptyState
                title="No businesses registered under this account yet"
                description="Register your first shop, restaurant, clinic, or wholesale supply business to manage profiles, branches, compliance documents, and campaigns."
                actions={<Link href="/business/new" className="sd-btn sd-btn-lime">+ List Your First Business</Link>}
              />
            ) : (
              <div className="sd-card" style={{ padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Verification & Trust Breakdown</h2>
                  <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setActiveTab("documents")}>
                    Manage Licences & Docs →
                  </button>
                </div>
                <DataTable
                  rowKey={(row) => row.id}
                  rows={businesses}
                  columns={[
                    { key: "name", header: "Business", render: (r) => <strong>{r.name}</strong> },
                    { key: "branches", header: "Branches", render: (r) => `${r.branches?.length || 1}` },
                    {
                      key: "bizVerify",
                      header: "Listing Verification",
                      render: (r) => (
                        <StatusBadge variant={r.verificationStatus === "VERIFIED" ? "verified" : r.verificationStatus === "REJECTED" ? "rejected" : "pending"}>
                          {r.verificationStatus}
                        </StatusBadge>
                      ),
                    },
                    {
                      key: "docVerify",
                      header: "Documents",
                      render: (r) => {
                        const verifiedDocs = (r.documents || []).filter((d) => d.status === "VERIFIED").length;
                        const totalDocs = (r.documents || []).length;
                        return totalDocs === 0
                          ? <StatusBadge variant="neutral">None Uploaded</StatusBadge>
                          : <StatusBadge variant={verifiedDocs > 0 ? "verified" : "pending"}>{verifiedDocs}/{totalDocs} Verified</StatusBadge>;
                      },
                    },
                    { key: "rating", header: "Rating", render: (r) => <RatingBadge avgRating={r.avgRating} reviewCount={r.reviewCount} compact /> },
                  ]}
                />
              </div>
            )}
          </div>
        )}

        {/* MY BUSINESSES */}
        {!loading && !apiError && activeTab === "business" && (
          <div style={{ display: "grid", gap: 20 }}>
            {businesses.length === 0 ? (
              <EmptyState title="No businesses found" description="Create your business listing to manage profile details and upload storefront photos." actions={<Link href="/business/new" className="sd-btn sd-btn-lime">+ List a Business</Link>} />
            ) : (
              businesses.map((b) => (
                <article key={b.id} className="sd-card" style={{ padding: 22, display: "grid", gap: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <h2 style={{ margin: 0, fontSize: 20 }}>{b.name}</h2>
                        <StatusBadge variant={b.verificationStatus === "VERIFIED" ? "verified" : b.verificationStatus === "REJECTED" ? "rejected" : "pending"}>
                          {b.verificationStatus}
                        </StatusBadge>
                        {b.businessType && <StatusBadge variant="neutral">{b.businessType}</StatusBadge>}
                      </div>
                      <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
                        {b.subcategory?.category?.name} · {b.subcategory?.name} · {[b.address, b.area, b.city, b.pincode].filter(Boolean).join(", ")}
                      </p>
                      <span className="sd-mono" style={{ fontSize: 11, color: "var(--sd-muted)" }}>Canonical ID: {b.id}</span>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Link href={`/business/${b.id}`} className="sd-btn sd-btn-secondary sd-btn-sm">
                        {b.verificationStatus === "VERIFIED" ? "View Public Profile ↗" : "Preview Listing ↗"}
                      </Link>
                      <button type="button" className="sd-btn sd-btn-forest sd-btn-sm" onClick={() => setPhotoModalBusiness(b)}>
                        📷 Photos ({b.photos?.length || 0})
                      </button>
                      <button type="button" className="sd-btn sd-btn-lime sd-btn-sm" onClick={() => startEditing(b)}>
                        Edit Details
                      </button>
                      <button type="button" className="sd-btn sd-btn-danger sd-btn-sm" onClick={() => setConfirmDeactivate(b)}>
                        Deactivate
                      </button>
                    </div>
                  </div>

                  {b.verificationStatus === "REJECTED" && b.rejectionReason && (
                    <div className="sd-state-card is-error" style={{ padding: "10px 14px" }}>
                      <strong style={{ fontSize: 13 }}>Admin Review Note: {b.rejectionReason}</strong>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {/* REAL POSTGRESQL BRANCHES TAB */}
        {!loading && !apiError && activeTab === "branches" && (
          <div style={{ display: "grid", gap: 20 }}>
            {!selectedBusiness ? (
              <EmptyState title="No business selected" description="Create a business first to manage branches." />
            ) : (
              <>
                <div className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Branches for "{selectedBusiness.name}"</h2>
                  <div style={{ display: "grid", gap: 10 }}>
                    {(selectedBusiness.branches || []).map((br) => (
                      <div key={br.id} className="sd-card" style={{ padding: 14, background: "var(--sd-bg)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <strong>{br.name}</strong>
                            {br.isPrimary && <StatusBadge variant="verified">Primary Branch</StatusBadge>}
                          </div>
                          <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>
                            {[br.address, br.area, br.city, br.state, br.pincode].filter(Boolean).join(", ")}
                            {br.phone ? ` · ${br.phone}` : ""}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 8 }}>
                          {!br.isPrimary && (
                            <button
                              type="button"
                              className="sd-btn sd-btn-secondary sd-btn-sm"
                              onClick={async () => {
                                if (!token) return;
                                await updateBusinessBranch(selectedBusiness.id, br.id, { isPrimary: true }, token);
                                await loadOwnedBusinesses(token);
                                notify(`Set "${br.name}" as primary branch.`);
                              }}
                            >
                              Make Primary
                            </button>
                          )}
                          {(selectedBusiness.branches || []).length > 1 && (
                            <button
                              type="button"
                              className="sd-btn sd-btn-danger sd-btn-sm"
                              onClick={async () => {
                                if (!token) return;
                                await deleteBusinessBranch(selectedBusiness.id, br.id, token);
                                await loadOwnedBusinesses(token);
                                notify("Branch removed.");
                              }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleCreateBranch} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h3 style={{ margin: 0, fontSize: 17 }}>Add Another Branch Under This Canonical Business ID</h3>
                  <div className="sd-grid-2">
                    <input className="sd-input" required placeholder="Branch Name (e.g. Ward 7 Outlet)" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
                    <input className="sd-input" placeholder="Branch Phone (optional)" value={branchPhone} onChange={(e) => setBranchPhone(e.target.value)} />
                    <input className="sd-input" required placeholder="Street Address" value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} />
                    <input className="sd-input" required placeholder="Locality / Area" value={branchArea} onChange={(e) => setBranchArea(e.target.value)} />
                    <input className="sd-input" required placeholder="City" value={branchCity} onChange={(e) => setBranchCity(e.target.value)} />
                    <input className="sd-input" required placeholder="Pincode" value={branchPincode} onChange={(e) => setBranchPincode(e.target.value)} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={savingBranch}>
                      {savingBranch ? "Saving…" : "+ Add Branch"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        )}

        {/* REAL VERIFICATION DOCUMENTS TAB */}
        {!loading && !apiError && activeTab === "documents" && (
          <div style={{ display: "grid", gap: 20 }}>
            {!selectedBusiness ? (
              <EmptyState title="No business selected" description="Create a business listing before uploading compliance licences." />
            ) : (
              <>
                <form onSubmit={handleUploadDocument} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Submit Compliance & Verification Document</h2>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)" }}>
                    Accepted formats: PDF, JPEG, PNG, WebP (up to 10 MB). Stored securely and reviewed by SahiDukkaan admins.
                  </p>
                  <div className="sd-grid-2">
                    <select className="sd-select" value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)}>
                      <option value="GST_CERTIFICATE">GST Certificate</option>
                      <option value="FSSAI_LICENSE">FSSAI Food Licence</option>
                      <option value="SHOP_ACT_LICENSE">Shop Act Registration (Gumasta)</option>
                      <option value="TRADE_LICENSE">Municipal Trade Licence</option>
                      <option value="OWNER_ID_PROOF">Owner Identity Proof</option>
                      <option value="ADDRESS_PROOF">Premises Address Proof</option>
                      <option value="OTHER">Other Supporting Document</option>
                    </select>
                    <input className="sd-input" placeholder="Document Title (e.g. Maharashtra Shop Act 2026)" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required />
                    <input className="sd-input" placeholder="Registration / Licence No. (optional)" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
                    <input
                      type="file"
                      className="sd-input"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      required
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={uploadingDoc || !docFile}>
                      {uploadingDoc ? "Uploading…" : "Upload for Verification"}
                    </button>
                  </div>
                </form>

                <DataTable
                  rowKey={(d) => d.id}
                  rows={selectedBusiness.documents || []}
                  emptyText="No verification documents uploaded for this business yet."
                  columns={[
                    { key: "title", header: "Document", render: (d) => <strong>{d.title}</strong> },
                    { key: "type", header: "Type", render: (d) => d.documentType },
                    { key: "num", header: "Reg. No.", render: (d) => d.documentNumber || "—" },
                    {
                      key: "status",
                      header: "Review Status",
                      render: (d) => (
                        <div>
                          <StatusBadge variant={d.status === "VERIFIED" ? "verified" : d.status === "REJECTED" ? "rejected" : "pending"}>
                            {d.status}
                          </StatusBadge>
                          {d.reviewerNotes && <div style={{ fontSize: 11, color: "var(--sd-muted)", marginTop: 4 }}>{d.reviewerNotes}</div>}
                        </div>
                      ),
                    },
                    {
                      key: "actions",
                      header: "Actions",
                      render: (d) => (
                        <button
                          type="button"
                          className="sd-btn sd-btn-danger sd-btn-sm"
                          onClick={async () => {
                            if (!token) return;
                            await deleteVerificationDocument(selectedBusiness.id, d.id, token);
                            await loadOwnedBusinesses(token);
                            notify("Document deleted.");
                          }}
                        >
                          Delete
                        </button>
                      ),
                    },
                  ]}
                />
              </>
            )}
          </div>
        )}

        {/* REAL TEAM & STAFF PERMISSIONS TAB */}
        {!loading && !apiError && activeTab === "team" && (
          <div style={{ display: "grid", gap: 20 }}>
            {!selectedBusiness ? (
              <EmptyState title="No business selected" description="Create a business before assigning team members." />
            ) : (
              <>
                <form onSubmit={handleInviteMember} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Authorise Staff Account for "{selectedBusiness.name}"</h2>
                  <div className="sd-grid-2">
                    <input
                      type="email"
                      className="sd-input"
                      required
                      placeholder="Registered user email (e.g. manager@sahidukkaan.in)"
                      value={memberEmail}
                      onChange={(e) => setMemberEmail(e.target.value)}
                    />
                    <select className="sd-select" value={memberRole} onChange={(e) => setMemberRole(e.target.value as "MANAGER" | "STAFF" | "CHEF" | "ACCOUNTANT")}>
                      <option value="MANAGER">Manager (Catalogue, Orders & Promos)</option>
                      <option value="STAFF">Staff (Order Handling)</option>
                      <option value="CHEF">Kitchen / Chef</option>
                      <option value="ACCOUNTANT">Accountant</option>
                    </select>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={savingMember}>
                      {savingMember ? "Adding…" : "+ Grant Staff Access"}
                    </button>
                  </div>
                </form>

                <DataTable
                  rowKey={(m) => m.id}
                  rows={selectedBusiness.members || []}
                  emptyText="No staff accounts assigned."
                  columns={[
                    { key: "user", header: "Team Member", render: (m) => <div><strong>{m.user.fullName}</strong><div style={{ fontSize: 12, color: "var(--sd-muted)" }}>{m.user.email}</div></div> },
                    { key: "role", header: "Role", render: (m) => <StatusBadge variant="forest">{m.memberRole}</StatusBadge> },
                    {
                      key: "perms",
                      header: "Permissions",
                      render: (m) => [
                        m.canManageCatalogue && "Catalogue",
                        m.canManageOrders && "Orders",
                        m.canManagePromotions && "Promotions",
                      ].filter(Boolean).join(", ") || "View",
                    },
                    {
                      key: "actions",
                      header: "Manage",
                      render: (m) =>
                        m.memberRole === "OWNER" ? (
                          <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>Primary Owner</span>
                        ) : (
                          <button
                            type="button"
                            className="sd-btn sd-btn-danger sd-btn-sm"
                            onClick={async () => {
                              if (!token) return;
                              await removeBusinessMember(selectedBusiness.id, m.id, token);
                              await loadOwnedBusinesses(token);
                              notify("Team member removed.");
                            }}
                          >
                            Revoke
                          </button>
                        ),
                    },
                  ]}
                />
              </>
            )}
          </div>
        )}

        {/* REVIEWS WITH PUBLIC MERCHANT REPLY */}
        {!loading && !apiError && activeTab === "reviews" && (
          <div style={{ display: "grid", gap: 18 }}>
            {selectedBusiness?.reviews && selectedBusiness.reviews.length > 0 ? (
              selectedBusiness.reviews.map((rev) => (
                <div key={rev.id} className="sd-card" style={{ padding: 18, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{rev.user?.fullName || "Customer"}</strong>
                    <span className="sd-badge sd-badge-forest">★ {rev.rating}.0</span>
                  </div>
                  {rev.comment && <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)" }}>{rev.comment}</p>}
                  {rev.merchantReply && (
                    <div className="sd-state-card is-info" style={{ padding: "10px 14px" }}>
                      <strong style={{ fontSize: 12 }}>Your Published Reply:</strong>
                      <p style={{ margin: "4px 0 0", fontSize: 13 }}>{rev.merchantReply}</p>
                    </div>
                  )}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const draft = (revReplyDrafts[rev.id] ?? "").trim();
                      if (!token || !draft) return;
                      setReplyBusyId(rev.id);
                      try {
                        await replyToReview(selectedBusiness.id, rev.id, draft, token);
                        await loadOwnedBusinesses(token);
                        notify("Review response published.");
                      } finally {
                        setReplyBusyId(null);
                      }
                    }}
                    style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
                  >
                    <input
                      className="sd-input"
                      style={{ flex: 1, minWidth: 220 }}
                      value={revReplyDrafts[rev.id] ?? rev.merchantReply ?? ""}
                      onChange={(e) => setRevReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Write or update public reply to customer..."
                      minLength={2}
                      required
                    />
                    <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={replyBusyId === rev.id}>
                      {replyBusyId === rev.id ? "Publishing…" : rev.merchantReply ? "Update Reply" : "Reply"}
                    </button>
                  </form>
                </div>
              ))
            ) : (
              <EmptyState title="No customer reviews yet" description="No customer reviews have been submitted for your selected listing yet." />
            )}
          </div>
        )}

        {/* REAL POSTGRESQL ENQUIRIES INBOX */}
        {!loading && !apiError && activeTab === "enquiries" && (
          <div style={{ display: "grid", gap: 18 }}>
            {enquiries.length === 0 ? (
              <EmptyState
                title="No customer enquiries received yet"
                description="When shoppers message this business via the Enquire button, their contact details and questions appear here immediately."
              />
            ) : (
              enquiries.map((enq) => (
                <div key={enq.id} className="sd-card" style={{ padding: 20, display: "grid", gap: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div>
                      <strong>{enq.customerName}</strong>
                      <span style={{ marginLeft: 10, fontSize: 13, color: "var(--sd-muted)" }}>
                        📞 {enq.customerPhone} {enq.customerEmail ? `· ${enq.customerEmail}` : ""}
                      </span>
                    </div>
                    <StatusBadge variant={enq.status === "RESPONDED" ? "verified" : "pending"}>
                      {enq.status}
                    </StatusBadge>
                  </div>
                  <p style={{ margin: 0, fontSize: 14 }}>{enq.message}</p>
                  {enq.merchantReply && (
                    <div className="sd-state-card is-info" style={{ padding: "10px 14px" }}>
                      <strong style={{ fontSize: 12 }}>Your Response:</strong>
                      <p style={{ margin: "4px 0 0", fontSize: 13 }}>{enq.merchantReply}</p>
                    </div>
                  )}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const draft = (enqReplyDrafts[enq.id] ?? "").trim();
                      if (!token || !selectedBusiness || !draft) return;
                      setReplyBusyId(enq.id);
                      try {
                        await replyBusinessEnquiry(
                          selectedBusiness.id,
                          enq.id,
                          { reply: draft, status: "RESPONDED" },
                          token
                        );
                        await loadEnquiriesForBusiness(selectedBusiness.id, token);
                        notify("Reply sent to customer enquiry.");
                      } finally {
                        setReplyBusyId(null);
                      }
                    }}
                    style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
                  >
                    <input
                      className="sd-input"
                      style={{ flex: 1, minWidth: 220 }}
                      value={enqReplyDrafts[enq.id] ?? enq.merchantReply ?? ""}
                      onChange={(e) => setEnqReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))}
                      placeholder="Reply to this customer enquiry..."
                      minLength={2}
                      required
                    />
                    <button type="submit" className="sd-btn sd-btn-forest sd-btn-sm" disabled={replyBusyId === enq.id}>
                      {replyBusyId === enq.id ? "Sending…" : "Send Reply"}
                    </button>
                  </form>
                </div>
              ))
            )}
          </div>
        )}

        {/* REAL POSTGRESQL CATALOGUE & WEEKLY HOURS (STAGE D) */}
        {!loading && !apiError && activeTab === "catalogue" && selectedBusiness && token && (
          <MerchantCatalogueTab
            business={selectedBusiness}
            token={token}
            onRefresh={() => loadOwnedBusinesses(token)}
            onNotify={notify}
          />
        )}

        {/* REAL POSTGRESQL CONSUMER ORDERS & BOOKINGS (STAGE D) */}
        {!loading && !apiError && activeTab === "orders" && selectedBusiness && token && (
          <MerchantOrdersTab
            businessId={selectedBusiness.id}
            token={token}
            onNotify={notify}
          />
        )}

        {/* REAL POSTGRESQL MERCHANT ANALYTICS & COMPLETENESS (STAGE E) */}
        {!loading && !apiError && activeTab === "analytics" && selectedBusiness && token && (
          <MerchantAnalyticsTab
            businessId={selectedBusiness.id}
            businessName={selectedBusiness.name}
            token={token}
            onJumpToTab={(t) => setActiveTab(t)}
          />
        )}

        {/* REAL POSTGRESQL WORKSPACE CAPABILITIES & COMPLIANCE SETTINGS (STAGE E) */}
        {!loading && !apiError && activeTab === "settings" && selectedBusiness && token && (
          <MerchantSettingsTab
            business={selectedBusiness}
            token={token}
            onRefresh={() => loadOwnedBusinesses(token)}
            onNotify={notify}
          />
        )}

        {/* REAL POSTGRESQL PROMOTIONS & COUPON REDEMPTION (STAGE F) */}
        {!loading && !apiError && activeTab === "promotions" && selectedBusiness && token && (
          <MerchantPromotionsTab
            businessId={selectedBusiness.id}
            businessName={selectedBusiness.name}
            token={token}
            onNotify={notify}
          />
        )}
      </div>

      {/* Edit Business Modal */}
      {editingBusiness && (
        <div className="sd-modal-overlay" onClick={() => setEditingBusiness(null)} role="dialog" aria-modal="true">
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sd-modal-head">
              <h2>Edit "{editingBusiness.name}"</h2>
              <button type="button" className="sd-modal-close" onClick={() => setEditingBusiness(null)}>×</button>
            </div>
            <form onSubmit={handleSaveEdit} className="sd-form-grid">
              <div className="sd-field">
                <label htmlFor="edit-name">Business Name</label>
                <input id="edit-name" className="sd-input" required value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div className="sd-field">
                <label htmlFor="edit-desc">Description</label>
                <textarea id="edit-desc" className="sd-textarea" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
              </div>
              <div className="sd-field">
                <label htmlFor="edit-addr">Address</label>
                <input id="edit-addr" className="sd-input" required value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
              </div>
              <div className="sd-grid-2">
                <div className="sd-field">
                  <label htmlFor="edit-area">Area</label>
                  <input id="edit-area" className="sd-input" required value={editArea} onChange={(e) => setEditArea(e.target.value)} />
                </div>
                <div className="sd-field">
                  <label htmlFor="edit-city">City</label>
                  <input id="edit-city" className="sd-input" required value={editCity} onChange={(e) => setEditCity(e.target.value)} />
                </div>
              </div>
              <div className="sd-grid-2">
                <div className="sd-field">
                  <label htmlFor="edit-phone">Phone</label>
                  <input id="edit-phone" className="sd-input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </div>
                <div className="sd-field">
                  <label htmlFor="edit-email">Email</label>
                  <input id="edit-email" className="sd-input" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button type="button" className="sd-btn sd-btn-secondary" onClick={() => setEditingBusiness(null)}>Cancel</button>
                <button type="submit" className="sd-btn sd-btn-lime" disabled={savingEdit}>
                  {savingEdit ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {photoModalBusiness && (
        <BusinessPhotoManager
          businessId={photoModalBusiness.id}
          businessName={photoModalBusiness.name}
          initialPhotos={photoModalBusiness.photos || []}
          isOpen={Boolean(photoModalBusiness)}
          onClose={() => setPhotoModalBusiness(null)}
          onPhotosUpdated={(updatedPhotos) =>
            setBusinesses((prev) =>
              prev.map((b) => (b.id === photoModalBusiness.id ? { ...b, photos: updatedPhotos } : b))
            )
          }
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeactivate)}
        title="Deactivate business listing?"
        message={`Are you sure you want to deactivate "${confirmDeactivate?.name}"? It will be hidden from public search via soft-delete (isActive = false).`}
        confirmLabel="Yes, Deactivate"
        confirmVariant="danger"
        loading={deactivating}
        onConfirm={() => void handleConfirmDeactivate()}
        onCancel={() => setConfirmDeactivate(null)}
      />
    </main>
  );
}
