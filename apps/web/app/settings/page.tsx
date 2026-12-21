"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { changePassword, updateMe } from "@/lib/api";
import { getStoredAuth, setStoredAuth, type AuthUser } from "@/lib/auth";
import { useLocale, type SupportedLocale } from "@/lib/i18n";
import {
  SUPPORTED_CITIES,
  DEFAULT_CITY_STORAGE_KEY,
  clearStoredLocation,
  getStoredLocation,
  setStoredLocation,
} from "@/lib/location";
import { SAVED_STORAGE_KEY, RECENT_STORAGE_KEY } from "@/lib/saved";

export default function SettingsPage() {
  const { locale, t, setLocale } = useLocale();
  const [defaultCity, setDefaultCity] = useState("Shrirampur");
  const [toast, setToast] = useState("");
  const [mounted, setMounted] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    const auth = getStoredAuth();
    setToken(auth.token);
    setUser(auth.user);

    try {
      const loc = getStoredLocation();
      const savedCity = localStorage.getItem(DEFAULT_CITY_STORAGE_KEY);
      if (loc.city) setDefaultCity(loc.city);
      else if (savedCity) setDefaultCity(savedCity);
    } catch {
      // ignore
    }
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  async function handleLanguageSelect(next: SupportedLocale) {
    setLocale(next);
    if (token) {
      try {
        const res = await updateMe({ preferredLanguage: next }, token);
        setStoredAuth(token, res.user);
        setUser(res.user);
      } catch {
        // local preference updated
      }
    }
    showToast(`${t.nav.langLabel}: ${next.toUpperCase()}`);
  }

  function handleCityChange(newCity: string) {
    setDefaultCity(newCity);
    const cityInfo = SUPPORTED_CITIES.find((c) => c.city === newCity);
    setStoredLocation({
      label: cityInfo?.label || newCity,
      city: newCity,
      mode: "manual",
      updatedAt: Date.now(),
    });
    showToast(`${t.settings.locationTitle}: ${cityInfo?.label || newCity}`);
  }

  function handleClearSaved() {
    try {
      localStorage.removeItem(SAVED_STORAGE_KEY);
      localStorage.removeItem(RECENT_STORAGE_KEY);
      showToast("Saved & recently viewed places cleared.");
    } catch {
      // ignore
    }
  }

  function handleClearLocation() {
    clearStoredLocation();
    showToast("Stored location reset.");
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setPwFeedback(null);

    if (newPassword.length < 8) {
      setPwFeedback({ type: "error", text: t.auth.passwordMinError });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: "error", text: t.auth.passwordMismatchError });
      return;
    }

    setPwLoading(true);
    try {
      const res = await changePassword({ currentPassword, newPassword }, token);
      setStoredAuth(res.token, res.user);
      setToken(res.token);
      setUser(res.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwFeedback({ type: "success", text: "Password updated and older sessions revoked." });
    } catch (err: unknown) {
      setPwFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update password.",
      });
    } finally {
      setPwLoading(false);
    }
  }

  if (!mounted) return null;

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 780 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.settings.title}</h1>
            <p>{t.settings.subtitle}</p>
          </div>
          <Link href="/account" className="sd-btn sd-btn-secondary sd-btn-sm">
            ← {t.nav.account}
          </Link>
        </header>

        {toast && (
          <div className="sd-state-card is-info" role="status" style={{ padding: "10px 14px", marginBottom: 16 }}>
            <strong style={{ fontSize: 13 }}>✓ {toast}</strong>
          </div>
        )}

        <div className="sd-card" style={{ padding: 20, display: "grid", gap: 22 }}>
          <section style={{ display: "grid", gap: 12 }}>
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>{t.settings.languageTitle}</h2>
              <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)" }}>{t.settings.languageDesc}</p>
            </div>
            <div className="sd-pill-row" role="group" aria-label={t.settings.languageTitle}>
              {(
                [
                  { code: "en", label: "English" },
                  { code: "hi", label: "हिन्दी (Hindi)" },
                  { code: "mr", label: "मराठी (Marathi)" },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={`sd-pill-btn ${locale === item.code ? "is-active" : ""}`}
                  onClick={() => void handleLanguageSelect(item.code)}
                  aria-pressed={locale === item.code}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section style={{ display: "grid", gap: 14, borderTop: "1px solid var(--sd-border)", paddingTop: 18 }}>
            <h2 style={{ margin: 0, fontSize: 17 }}>{t.settings.locationTitle}</h2>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>{t.selectCity}</strong>
              </div>
              <select
                className="sd-select"
                style={{ width: "auto", minWidth: 210 }}
                value={defaultCity}
                onChange={(e) => handleCityChange(e.target.value)}
                aria-label={t.selectCity}
              >
                {SUPPORTED_CITIES.map((item) => (
                  <option key={item.city} value={item.city}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>Reset stored city/GPS preference</span>
              <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={handleClearLocation}>
                Reset Location
              </button>
            </div>
          </section>

          {user && token && (
            <section style={{ display: "grid", gap: 14, borderTop: "1px solid var(--sd-border)", paddingTop: 18 }}>
              <div>
                <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>{t.settings.securityTitle}</h2>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)" }}>
                  <strong>{user.email}</strong>
                </p>
              </div>

              {pwFeedback && (
                <div
                  className={`sd-state-card ${pwFeedback.type === "success" ? "is-info" : "is-error"}`}
                  role="status"
                  style={{ padding: "12px 16px" }}
                >
                  <strong style={{ fontSize: 13 }}>{pwFeedback.text}</strong>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} style={{ display: "grid", gap: 12 }}>
                <div className="sd-grid-3">
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                    Current Password
                    <input
                      type="password"
                      className="sd-input"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                  </label>
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                    {t.auth.newPasswordLabel}
                    <input
                      type="password"
                      className="sd-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                  </label>
                  <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
                    {t.auth.confirmPasswordLabel}
                    <input
                      type="password"
                      className="sd-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                  </label>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={pwLoading}>
                    {pwLoading ? t.common.loading : t.common.save}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", borderTop: "1px solid var(--sd-border)", paddingTop: 18 }}>
            <div>
              <h2 style={{ margin: "0 0 4px", fontSize: 17 }}>{t.settings.clearSavedTitle}</h2>
              <span style={{ fontSize: 13, color: "var(--sd-muted)" }}>{t.nav.saved}</span>
            </div>
            <button type="button" className="sd-btn sd-btn-danger sd-btn-sm" onClick={handleClearSaved}>
              Clear Saved &amp; Recent
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
