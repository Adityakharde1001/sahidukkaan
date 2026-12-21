"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { signup } from "@/lib/api";
import { setStoredAuth } from "@/lib/auth";
import { useLocale, type SupportedLocale } from "@/lib/i18n";
import BrandLogo from "@/components/ui/BrandLogo";

export default function SignupPage() {
  const { locale, t, setLocale } = useLocale();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError(t.auth.passwordMinError);
      return;
    }
    setLoading(true);

    try {
      const result = await signup({
        fullName,
        email,
        password,
        phone: phone.trim() || undefined,
      });
      setStoredAuth(result.token, result.user);
      window.location.href = "/";
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not create your account. Please verify details."
      );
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
          <p className="eyebrow">{t.auth.joinEyebrow}</p>
          <h1>{t.auth.signupTitle}</h1>
          <p>{t.auth.signupDesc}</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            {t.auth.fullNameLabel}
            <input
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              minLength={2}
              required
            />
          </label>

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
            {t.auth.phoneOptionalLabel}
            <input
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="9822012345"
              autoComplete="tel"
            />
          </label>

          <label>
            {t.auth.passwordLabel}
            <div className="password-field">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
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
            {loading ? t.auth.signingUp : t.auth.signupBtn}
          </button>

          <p style={{ margin: 0, fontSize: 12, color: "var(--sd-muted)", lineHeight: 1.45 }}>
            By continuing, you acknowledge our <Link href="/terms">{t.footer.terms}</Link> and{" "}
            <Link href="/privacy">{t.footer.privacy}</Link>.
          </p>
        </form>

        <p className="auth-switch">
          {t.auth.hasAccount} <Link href="/login">{t.auth.loginBtn}</Link>
        </p>
      </div>
    </main>
  );
}
