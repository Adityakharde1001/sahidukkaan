"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";
import StatusBadge from "@/components/ui/StatusBadge";

interface PartnerPortalOverviewProps {
  title: string;
  tagline: string;
  phaseBadge: string;
  intendedUsers: string;
  benefits: string[];
  eligibility: string[];
  workflowSteps: string[];
  feeTerms: string;
  loginRedirect?: string;
}

export default function PartnerPortalOverview({
  title,
  tagline,
  phaseBadge,
  intendedUsers,
  benefits,
  eligibility,
  workflowSteps,
  feeTerms,
}: PartnerPortalOverviewProps) {
  const { t } = useLocale();

  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 960, margin: "0 auto" }}>
      <section className="sd-card" style={{ padding: 24, display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "grid", gap: 6 }}>
            <StatusBadge variant="info">{phaseBadge}</StatusBadge>
            <h1 style={{ margin: 0, fontSize: "clamp(1.35rem, 2.5vw, 1.85rem)" }}>{title}</h1>
            <p style={{ margin: 0, color: "var(--sd-muted)", fontSize: 14, lineHeight: 1.5 }}>{tagline}</p>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/login" className="sd-btn sd-btn-forest">{t.portals.signInCta}</Link>
            <Link href="/signup" className="sd-btn sd-btn-lime">{t.portals.createAccountCta}</Link>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: 13, color: "var(--sd-text-secondary)", borderTop: "1px solid var(--sd-border)", paddingTop: 12 }}>
          <strong>Intended for:</strong> {intendedUsers}
        </p>
      </section>

      <div className="sd-grid-2">
        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>{t.portals.benefitsHeading}</h2>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14, color: "var(--sd-muted)" }}>
            {benefits.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </section>

        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>{t.portals.eligibilityHeading}</h2>
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14, color: "var(--sd-muted)" }}>
            {eligibility.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>{t.portals.workflowHeading}</h2>
          <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14, color: "var(--sd-muted)" }}>
            {workflowSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>{t.portals.feesHeading}</h2>
          <p style={{ margin: 0, fontSize: 14, color: "var(--sd-muted)", lineHeight: 1.55 }}>{feeTerms}</p>
        </section>
      </div>
    </div>
  );
}
