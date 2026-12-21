"use client";

import { useLocale } from "@/lib/i18n";
import SupportTicketForm from "@/components/support/SupportTicketForm";

export default function GrievancePage() {
  const { t } = useLocale();

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 20 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.grievanceTitle}</h1>
            <p>Submit formal platform complaints, safety concerns, or listing/moderation escalations.</p>
          </div>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 8, fontSize: 14, color: "var(--sd-muted)" }}>
          <h2 style={{ margin: 0, fontSize: 16, color: "var(--sd-ink)" }}>Grievance Officer Particulars</h2>
          <div><strong>Designated Officer:</strong> [Pending Formal Appointment Prior to Commercial Launch]</div>
          <div><strong>Statutory Office Address:</strong> [Pending Publication After Legal Counsel Review]</div>
          <div><strong>Electronic Filing Channel:</strong> Active below (creates auditable Grievance Ticket ID tracked in SahiDukkaan Admin Console)</div>
        </section>

        <SupportTicketForm defaultCategory="GRIEVANCE" />
      </div>
    </main>
  );
}
