"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";

export default function PrivacyPolicyPage() {
  const { t } = useLocale();

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 18 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.privacyTitle}</h1>
            <p>How SahiDukkaan handles account data, selected locations, business documents, and enquiries.</p>
          </div>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <article className="sd-card" style={{ padding: 22, display: "grid", gap: 14, fontSize: 14, lineHeight: 1.6, color: "var(--sd-muted)" }}>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>1. Account &amp; Business Information Collected</h2>
            <p style={{ margin: 0 }}>
              We store only information you explicitly provide when creating an account (name, email, optional phone/city), placing orders/enquiries, or submitting a business listing and compliance documents for admin verification.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>2. Verification Document Confidentiality</h2>
            <p style={{ margin: 0 }}>
              Uploaded owner ID proofs, Shop Act licences, GST certificates, and FSSAI files are restricted to the business owner and authorized SahiDukkaan administrators for verification review. They are never published on public business pages.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>3. Location Data</h2>
            <p style={{ margin: 0 }}>
              Your chosen browsing city and optional browser GPS permission are used solely to show nearby verified businesses. You can clear stored location data anytime on <Link href="/settings" style={{ color: "var(--sd-forest)", fontWeight: 700 }}>Settings</Link>.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>4. Data Correction &amp; Deletion Requests</h2>
            <p style={{ margin: 0 }}>
              Submit a privacy or account deletion ticket anytime via <Link href="/contact?category=PRIVACY_LEGAL" style={{ color: "var(--sd-forest)", fontWeight: 700 }}>Contact &amp; Support</Link>.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
