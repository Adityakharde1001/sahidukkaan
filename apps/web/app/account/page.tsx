"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, getMe, logoutSession, updateMe } from "@/lib/api";
import {
  clearStoredAuth,
  getStoredAuth,
  getUserRoles,
  hasRole,
  setStoredAuth,
  type AuthUser,
} from "@/lib/auth";
import { getSavedBusinessIds } from "@/lib/saved";
import StatusBadge from "@/components/ui/StatusBadge";

export default function AccountPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [mounted, setMounted] = useState(false);

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi" | "mr">("en");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  function hydrateForm(u: AuthUser | null) {
    if (!u) return;
    setFullName(u.fullName || "");
    setPhone(u.phone || "");
    setCity(u.city || "");
    setStateVal(u.state || "");
    const lang = u.preferredLanguage === "hi" || u.preferredLanguage === "mr" ? u.preferredLanguage : "en";
    setPreferredLanguage(lang);
  }

  useEffect(() => {
    setMounted(true);
    setSavedCount(getSavedBusinessIds().length);
    const { token: storedToken, user: storedUser } = getStoredAuth();
    setToken(storedToken);
    setUser(storedUser);
    hydrateForm(storedUser);

    if (storedToken) {
      void getMe(storedToken)
        .then((res) => {
          setStoredAuth(res.token, res.user);
          setToken(res.token);
          setUser(res.user);
          hydrateForm(res.user);
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            clearStoredAuth();
            setToken(null);
            setUser(null);
          }
        });
    }
  }, []);

  async function handleLogout() {
    if (token) {
      await logoutSession(token);
    }
    clearStoredAuth();
    setToken(null);
    setUser(null);
    router.push("/login");
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const res = await updateMe(
        {
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          city: city.trim() || null,
          state: stateVal.trim() || null,
          preferredLanguage,
        },
        token
      );
      setStoredAuth(token, res.user);
      setUser(res.user);
      hydrateForm(res.user);
      setEditing(false);
      setProfileMsg({ type: "success", text: "Profile updated in database." });
    } catch (err: unknown) {
      setProfileMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save profile changes.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  if (!mounted) return null;

  const roleList = getUserRoles(user);

  return (
    <main className="sd-page">
      <div className="sd-container">
        <header className="sd-page-header">
          <div>
            <h1>Account</h1>
            <p>Manage your profile, activity, and partner workspaces.</p>
          </div>
        </header>

        {user ? (
          <>
            <section
              className="sd-card"
              style={{
                padding: 24,
                marginBottom: 28,
                display: "grid",
                gap: 20,
              }}
              aria-label="User profile"
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 18,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: "50%",
                      background: "var(--sd-deep-green)",
                      color: "var(--sd-lime)",
                      fontSize: 22,
                      fontWeight: 800,
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    {user.fullName ? user.fullName.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: 22 }}>{user.fullName}</h2>
                      {roleList.map((r) => (
                        <StatusBadge
                          key={r}
                          variant={r === "ADMIN" ? "success" : r === "OWNER" ? "forest" : "neutral"}
                        >
                          {r}
                        </StatusBadge>
                      ))}
                    </div>
                    <p style={{ margin: "4px 0 0", color: "var(--sd-muted)", fontSize: 14 }}>
                      {user.email}
                      {user.phone ? ` · ${user.phone}` : ""}
                      {user.city ? ` · ${user.city}${user.state ? `, ${user.state}` : ""}` : ""}
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sd-btn sd-btn-secondary sd-btn-sm"
                    onClick={() => {
                      setProfileMsg(null);
                      setEditing((v) => !v);
                    }}
                  >
                    {editing ? "Cancel Edit" : "Edit Profile"}
                  </button>
                  <Link href="/settings" className="sd-btn sd-btn-secondary sd-btn-sm">
                    Settings
                  </Link>
                  <button type="button" className="sd-btn sd-btn-danger sd-btn-sm" onClick={handleLogout}>
                    Log out
                  </button>
                </div>
              </div>

              {profileMsg && (
                <div
                  className={`sd-state-card ${profileMsg.type === "success" ? "is-info" : "is-error"}`}
                  role="status"
                  style={{ padding: "12px 16px" }}
                >
                  <strong style={{ fontSize: 13 }}>{profileMsg.text}</strong>
                </div>
              )}

              {editing && (
                <form
                  onSubmit={handleProfileSave}
                  style={{
                    display: "grid",
                    gap: 14,
                    paddingTop: 18,
                    borderTop: "1px solid var(--sd-border)",
                  }}
                >
                  <div className="sd-grid-2">
                    <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      Full Name
                      <input
                        className="sd-input"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                        minLength={2}
                        maxLength={120}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      Phone Number
                      <input
                        className="sd-input"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91..."
                        maxLength={15}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      City
                      <input
                        className="sd-input"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Shrirampur"
                        maxLength={80}
                      />
                    </label>
                    <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                      State
                      <input
                        className="sd-input"
                        value={stateVal}
                        onChange={(e) => setStateVal(e.target.value)}
                        placeholder="Maharashtra"
                        maxLength={80}
                      />
                    </label>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, fontWeight: 600 }}>
                      Preferred Language
                      <select
                        className="sd-select"
                        style={{ width: "auto" }}
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value as "en" | "hi" | "mr")}
                      >
                        <option value="en">English</option>
                        <option value="hi">हिन्दी (Hindi)</option>
                        <option value="mr">मराठी (Marathi)</option>
                      </select>
                    </label>

                    <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={savingProfile}>
                      {savingProfile ? "Saving…" : "Save Profile"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Grouped Account Actions */}
            <div style={{ display: "grid", gap: 20 }}>
              <section>
                <h2 style={{ margin: "0 0 10px", fontSize: 16 }}>Your Activity</h2>
                <div className="sd-grid-2">
                  <Link href="/saved" className="sd-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <div>
                      <strong style={{ display: "block", fontSize: 15 }}>Saved Places ({savedCount})</strong>
                      <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Bookmarked shops, food spots, and services</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--sd-forest)" }}>Open →</span>
                  </Link>

                  <Link href="/orders" className="sd-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <div>
                      <strong style={{ display: "block", fontSize: 15 }}>Orders &amp; Bookings</strong>
                      <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Active cart, consumer orders, and table bookings</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "var(--sd-forest)" }}>View →</span>
                  </Link>
                </div>
              </section>

              <section>
                <h2 style={{ margin: "0 0 10px", fontSize: 16 }}>Business &amp; Partner Workspaces</h2>
                <div className="sd-grid-3">
                  <Link href="/merchant" className="sd-card" style={{ padding: 16, display: "grid", gap: 6 }}>
                    <strong style={{ fontSize: 15 }}>Merchant Hub</strong>
                    <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Listings, catalogue, enquiries, and promotions</span>
                  </Link>

                  <Link href="/business/new" className="sd-card" style={{ padding: 16, display: "grid", gap: 6 }}>
                    <strong style={{ fontSize: 15 }}>List a Business</strong>
                    <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Register a new store, clinic, or branch</span>
                  </Link>

                  <Link href="/wholesale" className="sd-card" style={{ padding: 16, display: "grid", gap: 6 }}>
                    <strong style={{ fontSize: 15 }}>Wholesale B2B</strong>
                    <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Bulk catalogue, RFQs, and B2B orders</span>
                  </Link>

                  <Link href="/delivery" className="sd-card" style={{ padding: 16, display: "grid", gap: 6 }}>
                    <strong style={{ fontSize: 15 }}>Delivery Partner</strong>
                    <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Pickups, assignments, and route status</span>
                  </Link>

                  {hasRole(user, "ADMIN") && (
                    <Link
                      href="/admin"
                      className="sd-card"
                      style={{
                        padding: 16,
                        display: "grid",
                        gap: 6,
                        borderColor: "var(--sd-success-border)",
                        background: "var(--sd-success-bg)",
                      }}
                    >
                      <strong style={{ fontSize: 15, color: "var(--sd-success)" }}>Admin Console</strong>
                      <span style={{ fontSize: 13, color: "var(--sd-ink)" }}>
                        Verifications, moderation, and audit logs
                      </span>
                    </Link>
                  )}
                </div>
              </section>
            </div>
          </>
        ) : (
          <div className="sd-state-card" style={{ padding: 24 }}>
            <h3>Sign in to view your account</h3>
            <p>
              Access saved places, orders, business management, wholesale B2B, and partner tools with one account.
            </p>
            <div className="sd-state-actions">
              <Link href="/login" className="sd-btn sd-btn-forest">
                Log in
              </Link>
              <Link href="/signup" className="sd-btn sd-btn-lime">
                Create Account
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
