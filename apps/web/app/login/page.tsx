"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { login } from "@/lib/api";
import { setStoredAuth } from "@/lib/auth";
import { useLocale, type SupportedLocale } from "@/lib/i18n";
import BrandLogo from "@/components/ui/BrandLogo";

export default function LoginPage() {
  const { locale, t, setLocale } = useLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await login({ email, password });
      setStoredAuth(result.token, result.user);
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t.auth.invalidCreds);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <BrandLogo href="/" variant="full" size="md" priority />
          <div className="sd-lang-group" role="group" aria-label={t.nav.langLabel}>
            {(
              [
                { code: "en", label: "EN" },
                { code: "hi", label: "हि" },
                { code: "mr", label: "मरा" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                className={`sd-lang-btn ${locale === opt.code ? "is-active" : ""}`}
                onClick={() => setLocale(opt.code as SupportedLocale)}
                aria-pressed={locale === opt.code}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="auth-heading">
          <p className="eyebrow">{t.auth.welcomeBack}</p>
          <h1>{t.auth.loginTitle}</h1>
          <p>{t.auth.loginDesc}</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            {t.auth.emailLabel}
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>{t.auth.passwordLabel}</span>
              <Link href="/forgot-password" style={{ fontSize: 12, fontWeight: 600 }}>
                {t.auth.forgotPassword}
              </Link>
            </div>
            <div className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                className="password-toggle"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? t.auth.hidePass : t.auth.showPass}
                aria-pressed={showPassword}
              >
                {showPassword ? "◡" : "◉"}
              </button>
            </div>
          </label>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? t.auth.loggingIn : t.auth.loginBtn}
          </button>
        </form>

        <p className="auth-switch">
          {t.auth.noAccount} <Link href="/signup">{t.auth.signupBtn}</Link>
        </p>
      </div>
    </main>
  );
}
