"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { getAuthCapabilities, requestPasswordReset } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import BrandLogo from "@/components/ui/BrandLogo";
import type { AuthCapabilities } from "@/types/business";

export default function ForgotPasswordPage() {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [caps, setCaps] = useState<AuthCapabilities | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    void getAuthCapabilities()
      .then(setCaps)
      .catch(() => undefined);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.unconfiguredRecovery);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandLogo href="/" variant="full" size="lg" priority />
        </div>

        <div className="auth-heading">
          <p className="eyebrow">{t.nav.account}</p>
          <h1>{t.auth.forgotTitle}</h1>
          <p>{t.auth.forgotDesc}</p>
        </div>

        {caps && !caps.passwordResetConfigured && (
          <div className="sd-state-card is-warning" role="status" style={{ padding: "12px 14px", marginBottom: 14 }}>
            <p style={{ margin: 0, fontSize: 13 }}>{t.auth.unconfiguredRecovery}</p>
            <div style={{ marginTop: 8 }}>
              <Link href="/contact" className="sd-btn sd-btn-forest sd-btn-sm">
                {t.footer.contact} →
              </Link>
            </div>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            {t.auth.emailLabel}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}
          {success && <div className="sd-state-card" role="status" style={{ padding: "10px 12px" }}>{success}</div>}

          <button className="auth-submit" type="submit" disabled={loading || (caps ? !caps.passwordResetConfigured : false)}>
            {loading ? t.common.loading : t.auth.sendResetBtn}
          </button>
        </form>

        <div style={{ marginTop: 14, display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <Link href="/login">{t.auth.backToLogin}</Link>
          <Link href="/reset-password">Have token? →</Link>
        </div>
      </div>
    </main>
  );
}
