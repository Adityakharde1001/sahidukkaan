"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";

export default function TermsPage() {
  const { t } = useLocale();

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 18 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.termsTitle}</h1>
            <p>Rules governing local discovery, merchant listings, enquiries, orders, and acceptable use.</p>
          </div>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <article className="sd-card" style={{ padding: 22, display: "grid", gap: 14, fontSize: 14, lineHeight: 1.6, color: "var(--sd-muted)" }}>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>1. Platform Role &amp; Verification</h2>
            <p style={{ margin: 0 }}>
              SahiDukkaan provides local business discovery and merchant operations tools. Businesses appear in public search only after administrator review; uploading documents or entering GSTIN/FSSAI numbers alone does not grant a Verified badge.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>2. Merchant Responsibilities</h2>
            <p style={{ margin: 0 }}>
              Merchants are responsible for accurate pricing, operating hours, food safety compliance (FSSAI where applicable), and fulfilling confirmed customer orders, reservations, or B2B trade quotes.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>3. Listings &amp; Suspension</h2>
            <p style={{ margin: 0 }}>
              Inaccurate, misleading, or policy-violating businesses may be suspended immediately by moderators (`SUSPENDED` status). Any user can flag outdated or incorrect shop details via the Report action or <Link href="/contact?category=LISTING_CORRECTION" style={{ color: "var(--sd-forest)", fontWeight: 700 }}>Listing Correction Form</Link>.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
