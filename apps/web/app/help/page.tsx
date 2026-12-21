"use client";

import { useState } from "react";
import Link from "next/link";
import { checkApiHealth } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import StatusBadge from "@/components/ui/StatusBadge";

export default function HelpSupportPage() {
  const { t } = useLocale();
  const [healthResult, setHealthResult] = useState<{ checked: boolean; reachable: boolean; timestamp?: string }>({
    checked: false,
    reachable: false,
  });
  const [checking, setChecking] = useState(false);

  async function runCheck() {
    setChecking(true);
    const res = await checkApiHealth();
    setHealthResult({ checked: true, ...res });
    setChecking(false);
  }

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 20 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.helpTitle}</h1>
            <p>{t.footer.tagline}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            {healthResult.checked && (
              <StatusBadge variant={healthResult.reachable ? "verified" : "error"}>
                {healthResult.reachable ? "API Online" : "API Offline"}
              </StatusBadge>
            )}
            <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={runCheck} disabled={checking}>
              {checking ? t.common.loading : "Check API Status"}
            </button>
            <Link href="/contact" className="sd-btn sd-btn-forest sd-btn-sm">
              {t.legal.submitTicketBtn} →
            </Link>
          </div>
        </header>

        <div className="sd-grid-2">
          <article className="sd-card" style={{ padding: 18, display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Location-Accurate Discovery</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.5 }}>
              Select your town (such as Shrirampur) or enable GPS to see verified businesses matching your chosen area without silent cross-town substitution.
            </p>
          </article>

          <article className="sd-card" style={{ padding: 18, display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Verification Standards</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.5 }}>
              Submitted businesses start as Submitted or Pending Review and earn a Verified badge strictly after human moderator verification.
            </p>
          </article>

          <article className="sd-card" style={{ padding: 18, display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Account Recovery &amp; Orders</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.5 }}>
              Need help with an order, login access, or a suspended listing? File a persistent support ticket directly.{" "}
              <Link href="/contact" style={{ color: "var(--sd-forest)", fontWeight: 600 }}>{t.footer.contact} →</Link>
            </p>
          </article>

          <article className="sd-card" style={{ padding: 18, display: "grid", gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16 }}>Listing Corrections &amp; Grievances</h2>
            <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.5 }}>
              Spotted wrong shop timings or phone info? Report directly on the shop profile or open a{" "}
              <Link href="/grievance" style={{ color: "var(--sd-forest)", fontWeight: 600 }}>{t.footer.grievance} →</Link>
            </p>
          </article>
        </div>
      </div>
    </main>
  );
}
