"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";

export default function AboutPage() {
  const { t } = useLocale();

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 20 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.aboutTitle}</h1>
            <p>{t.footer.tagline}</p>
          </div>
          <Link href="/contact" className="sd-btn sd-btn-forest btn-sm">
            {t.footer.contact} →
          </Link>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <section className="sd-card" style={{ padding: 22, display: "grid", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Phased Marketplace Rollout</h2>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.55 }}>
            <li><strong>Phase 1 (Active):</strong> Shrirampur hyperlocal business discovery, category browsing, genuine business profiles, customer enquiries, and manual human verification before publishing listings.</li>
            <li><strong>Phase 2 (Opt-In Merchants):</strong> Digital storefront catalogues, operating-hours-checked bookings, and cash/pay-at-store consumer order lifecycles when enabled by verified merchants.</li>
            <li><strong>Phase 3 (Commercial Pilot):</strong> Transparent billing ledger for optional merchant growth plans and clearly labelled Sponsored placements for verified listings only.</li>
            <li><strong>Phase 4 &amp; Phase 5 (Structured Portals):</strong> Verified B2B wholesale supplier RFQ workflow and local delivery partner assignment coordination as merchant density scales.</li>
          </ul>
        </section>

        <section className="sd-card" style={{ padding: 22, display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Entity &amp; Launch Disclosures</h2>
          <div style={{ fontSize: 14, color: "var(--sd-muted)", display: "grid", gap: 6 }}>
            <div><strong>Launch Focus Market:</strong> Shrirampur, Ahilyanagar (Maharashtra) and nearby towns</div>
            <div><strong>Legal Entity &amp; CIN:</strong> [Pending Formal Corporate Registration &amp; Legal Review]</div>
            <div><strong>Registered Office Address:</strong> [Pending Publication After Legal Counsel Sign-Off]</div>
            <div><strong>Customer Support Workflow:</strong> Active via in-app <Link href="/contact" style={{ color: "var(--sd-forest)", fontWeight: 700 }}>Support Ticket Form</Link></div>
          </div>
        </section>
      </div>
    </main>
  );
}
