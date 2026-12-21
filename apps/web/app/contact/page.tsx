"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/lib/i18n";
import SupportTicketForm from "@/components/support/SupportTicketForm";
import type { SupportTicket } from "@/types/business";

function ContactContent() {
  const { t } = useLocale();
  const params = useSearchParams();
  const rawCategory = params.get("category") || "GENERAL";
  const businessId = params.get("businessId") || "";
  const validCategories: SupportTicket["category"][] = [
    "GENERAL",
    "LISTING_CORRECTION",
    "ORDER_ISSUE",
    "PARTNER_ONBOARDING",
    "GRIEVANCE",
    "PRIVACY_LEGAL",
  ];
  const defaultCategory = validCategories.includes(rawCategory as SupportTicket["category"])
    ? (rawCategory as SupportTicket["category"])
    : "GENERAL";

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 20 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.contactTitle}</h1>
            <p>Report inaccurate listings, recover account access, or message SahiDukkaan Operations directly.</p>
          </div>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <SupportTicketForm defaultCategory={defaultCategory} defaultBusinessId={businessId} />
      </div>
    </main>
  );
}

export default function ContactPage() {
  return (
    <Suspense fallback={<div className="sd-page"><div className="sd-container">Loading…</div></div>}>
      <ContactContent />
    </Suspense>
  );
}
