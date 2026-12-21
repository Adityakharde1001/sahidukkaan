"use client";

import { FormEvent, useEffect, useState } from "react";
import { createSupportTicket, getMySupportTickets } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import type { SupportTicket } from "@/types/business";
import StatusBadge from "@/components/ui/StatusBadge";

interface SupportTicketFormProps {
  defaultCategory?: SupportTicket["category"];
  defaultBusinessId?: string;
}

export default function SupportTicketForm({
  defaultCategory = "GENERAL",
  defaultBusinessId = "",
}: SupportTicketFormProps) {
  const { t } = useLocale();
  const [token, setToken] = useState<string | null>(null);
  const [category, setCategory] = useState<SupportTicket["category"]>(defaultCategory);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);

  useEffect(() => {
    setCategory(defaultCategory);
  }, [defaultCategory]);

  useEffect(() => {
    const auth = getStoredAuth();
    setToken(auth.token);
    if (auth.user) {
      setContactName((prev) => prev || auth.user!.fullName);
      setContactEmail((prev) => prev || auth.user!.email);
      setContactPhone((prev) => prev || auth.user!.phone || "");
    }
    if (auth.token) {
      void getMySupportTickets(auth.token)
        .then(setMyTickets)
        .catch(() => undefined);
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const created = await createSupportTicket(
        {
          category,
          subject: subject.trim(),
          message: message.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim() || undefined,
          businessId: defaultBusinessId.trim() || undefined,
        },
        token
      );
      setFeedback({
        ok: true,
        text: `${created.ticketNumber}: Support request recorded cleanly.`,
      });
      setSubject("");
      setMessage("");
      if (token) {
        const refreshed = await getMySupportTickets(token).catch(() => [created, ...myTickets]);
        setMyTickets(refreshed);
      } else {
        setMyTickets((prev) => [created, ...prev]);
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Could not submit support ticket.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <form onSubmit={handleSubmit} className="sd-card" style={{ padding: 22, display: "grid", gap: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18 }}>{t.legal.submitTicketTitle}</h2>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--sd-muted)" }}>
            {t.legal.submitTicketDesc}
          </p>
        </div>

        <div className="sd-grid-2">
          <div className="sd-field">
            <label htmlFor="sup-cat">{t.legal.categoryLabel}</label>
            <select
              id="sup-cat"
              className="sd-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicket["category"])}
            >
              <option value="GENERAL">General Enquiry / Account Help</option>
              <option value="LISTING_CORRECTION">Report Incorrect Business Details</option>
              <option value="ORDER_ISSUE">Order or Booking Issue</option>
              <option value="PARTNER_ONBOARDING">Merchant / Supplier / Delivery Onboarding</option>
              <option value="GRIEVANCE">Formal Grievance Redressal</option>
              <option value="PRIVACY_LEGAL">Privacy / Data Request</option>
            </select>
          </div>

          <div className="sd-field">
            <label htmlFor="sup-subj">{t.legal.subjectLabel} *</label>
            <input
              id="sup-subj"
              className="sd-input"
              required
              minLength={4}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
        </div>

        <div className="sd-field">
          <label htmlFor="sup-msg">{t.legal.messageLabel} *</label>
          <textarea
            id="sup-msg"
            className="sd-textarea"
            required
            minLength={10}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <div className="sd-grid-3">
          <div className="sd-field">
            <label htmlFor="sup-name">{t.legal.nameLabel} *</label>
            <input
              id="sup-name"
              className="sd-input"
              required
              minLength={2}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="sup-email">{t.legal.emailLabel} *</label>
            <input
              id="sup-email"
              type="email"
              className="sd-input"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </div>
          <div className="sd-field">
            <label htmlFor="sup-phone">{t.legal.phoneLabel}</label>
            <input
              id="sup-phone"
              type="tel"
              className="sd-input"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
          </div>
        </div>

        {feedback && (
          <div className={`sd-state-card ${feedback.ok ? "" : "is-error"}`} role="status" style={{ padding: "10px 14px" }}>
            <strong style={{ fontSize: 13 }}>{feedback.text}</strong>
          </div>
        )}

        <button type="submit" className="sd-btn sd-btn-forest" style={{ width: "fit-content" }} disabled={submitting}>
          {submitting ? t.legal.submittingTicket : t.legal.submitTicketBtn}
        </button>
      </form>

      {myTickets.length > 0 && (
        <section className="sd-card" style={{ padding: 20, display: "grid", gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{t.legal.myTicketsHeading}</h3>
          <div style={{ display: "grid", gap: 10 }}>
            {myTickets.map((tk) => (
              <div
                key={tk.id}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--sd-border)",
                  display: "grid",
                  gap: 4,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 14 }}>
                    <span className="sd-mono">{tk.ticketNumber}</span> · {tk.subject}
                  </strong>
                  <StatusBadge
                    variant={
                      tk.status === "RESOLVED" || tk.status === "CLOSED"
                        ? "verified"
                        : tk.status === "IN_REVIEW"
                        ? "info"
                        : "pending"
                    }
                  >
                    {tk.status}
                  </StatusBadge>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: "var(--sd-muted)" }}>{tk.message}</p>
                {tk.adminNotes && (
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--sd-forest)", fontWeight: 600 }}>
                    Team note: {tk.adminNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
