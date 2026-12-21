"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";

export default function RefundPolicyPage() {
  const { t } = useLocale();

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 860, display: "grid", gap: 18 }}>
        <header className="sd-page-header">
          <div>
            <h1>{t.legal.refundTitle}</h1>
            <p>Clear rules for pay-at-store orders, consumer cancellations, and merchant subscription invoices.</p>
          </div>
        </header>

        <div className="sd-state-card is-warning" role="note" style={{ padding: "14px 18px" }}>
          <p style={{ margin: 0, fontSize: 13 }}>{t.legal.pilotNotice}</p>
        </div>

        <article className="sd-card" style={{ padding: 22, display: "grid", gap: 14, fontSize: 14, lineHeight: 1.6, color: "var(--sd-muted)" }}>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>1. Consumer Orders (Cash on Delivery / Pay at Store)</h2>
            <p style={{ margin: 0 }}>
              Phase 1 and Phase 2 consumer orders on SahiDukkaan settle offline directly with the participating local business (`Cash on Delivery` or `Pay at Store`). Customers can self-cancel orders while status is `PENDING`.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>2. Online Pre-Payment Notice</h2>
            <p style={{ margin: 0 }}>
              Automated UPI/card refund processing is not active until an authorized payment gateway (Razorpay / Cashfree) and commercial settlement legal entity are onboarded.
            </p>
          </section>
          <section>
            <h2 style={{ margin: "0 0 6px", fontSize: 17, color: "var(--sd-ink)" }}>3. Order Disputes &amp; Support</h2>
            <p style={{ margin: 0 }}>
              If a merchant fails to honour a confirmed order or pricing quote, submit an <Link href="/contact?category=ORDER_ISSUE" style={{ color: "var(--sd-forest)", fontWeight: 700 }}>Order Issue Ticket</Link> with your Order Number.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
