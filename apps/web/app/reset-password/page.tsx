"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { resetPasswordWithToken } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import BrandLogo from "@/components/ui/BrandLogo";

function ResetPasswordContent() {
  const { t } = useLocale();
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (newPassword.length < 8) {
      setError(t.auth.passwordMinError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.passwordMismatchError);
      return;
    }
    setLoading(true);
    try {
      const res = await resetPasswordWithToken({ token: token.trim(), newPassword });
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed.");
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
          <h1>{t.auth.resetTitle}</h1>
          <p>{t.auth.resetDesc}</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            {t.auth.tokenLabel}
            <input
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
              minLength={16}
            />
          </label>
          <label>
            {t.auth.newPasswordLabel}
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </label>
          <label>
            {t.auth.confirmPasswordLabel}
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}
          {success && <div className="sd-state-card" role="status" style={{ padding: "10px 12px" }}>{success}</div>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? t.common.loading : t.auth.resetSubmitBtn}
          </button>
        </form>

        <div style={{ marginTop: 14, fontSize: 13 }}>
          <Link href="/login">{t.auth.backToLogin}</Link>
        </div>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-page">Loading…</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
