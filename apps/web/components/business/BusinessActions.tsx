"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  claimBusiness,
  saveBusinessBookmark,
  submitBusinessEnquiry,
  submitReport,
  trackBusinessEvent,
  unsaveBusinessBookmark,
} from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import { toggleSavedBusinessId, isBusinessSaved } from "@/lib/saved";

interface BusinessActionsProps {
  businessId: string;
  businessName: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  address: string;
  city?: string | null;
  isClaimed?: boolean;
}

export default function BusinessActions({
  businessId,
  businessName,
  phone,
  email,
  website,
  latitude,
  longitude,
  address,
  city,
  isClaimed = true,
}: BusinessActionsProps) {
  const [copiedToast, setCopiedToast] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  // Real Enquiry modal state
  const [isEnquireOpen, setIsEnquireOpen] = useState(false);
  const [enquiryName, setEnquiryName] = useState("");
  const [enquiryPhone, setEnquiryPhone] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquiryLoading, setEnquiryLoading] = useState(false);
  const [enquiryError, setEnquiryError] = useState("");
  const [enquirySubmitted, setEnquirySubmitted] = useState(false);

  // Report Incorrect Info modal state
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Incorrect phone or address");
  const [reportDetails, setReportDetails] = useState("");
  const [reportLoading, setReportLoading] = useState(false);
  const [reportDone, setReportDone] = useState(false);

  // Claim Business modal state
  const [isClaimOpen, setIsClaimOpen] = useState(false);
  const [claimNote, setClaimNote] = useState("");
  const [claimPhone, setClaimPhone] = useState("");
  const [claimError, setClaimError] = useState("");
  const [claimDone, setClaimDone] = useState(false);

  useEffect(() => {
    setIsSaved(isBusinessSaved(businessId));
    const { user } = getStoredAuth();
    if (user?.fullName && !enquiryName) setEnquiryName(user.fullName);
    if (user?.phone && !enquiryPhone) setEnquiryPhone(user.phone);
  }, [businessId]);

  const mapsUrl =
    latitude != null && longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [businessName, address, city].filter(Boolean).join(", ")
        )}`;

  const formattedWebsite = website
    ? website.startsWith("http://") || website.startsWith("https://")
      ? website
      : `https://${website}`
    : null;

  async function handleShare() {
    const shareData = {
      title: `${businessName} on SahiDukkaan`,
      text: `Check out ${businessName} on SahiDukkaan!`,
      url: window.location.href,
    };
    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2500);
    } catch {
      // Ignore
    }
  }

  async function handleToggleSave() {
    const res = toggleSavedBusinessId(businessId);
    setIsSaved(res.saved);
    const { token } = getStoredAuth();
    if (token) {
      try {
        if (res.saved) await saveBusinessBookmark(businessId, token);
        else await unsaveBusinessBookmark(businessId, token);
      } catch {
        // Offline graceful fallback
      }
    }
  }

  async function handleEnquirySubmit(e: FormEvent) {
    e.preventDefault();
    setEnquiryError("");
    setEnquiryLoading(true);
    try {
      const { token, user } = getStoredAuth();
      await submitBusinessEnquiry(
        businessId,
        {
          customerName: enquiryName.trim(),
          customerPhone: enquiryPhone.trim(),
          customerEmail: user?.email,
          message: enquiryMessage.trim(),
        },
        token || undefined
      );
      setEnquirySubmitted(true);
      setEnquiryMessage("");
    } catch (err) {
      setEnquiryError(err instanceof Error ? err.message : "Could not send enquiry.");
    } finally {
      setEnquiryLoading(false);
    }
  }

  async function handleReportSubmit(e: FormEvent) {
    e.preventDefault();
    setReportLoading(true);
    try {
      const { token } = getStoredAuth();
      await submitReport(
        {
          targetType: "BUSINESS",
          businessId,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        },
        token || undefined
      );
      setReportDone(true);
    } finally {
      setReportLoading(false);
    }
  }

  async function handleClaimSubmit(e: FormEvent) {
    e.preventDefault();
    setClaimError("");
    const { token, user } = getStoredAuth();
    if (!token) {
      setClaimError("Please log in first to submit a business ownership claim.");
      return;
    }
    try {
      await claimBusiness(
        businessId,
        {
          businessEmail: user?.email,
          businessPhone: claimPhone.trim() || undefined,
          evidenceNote: claimNote.trim(),
        },
        token
      );
      setClaimDone(true);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : "Failed to submit claim.");
    }
  }

  return (
    <section className="business-actions-bar" aria-label="Business quick actions" style={{ position: "relative" }}>
      <div className="actions-button-grid">
        {phone ? (
          <a
            href={`tel:${phone}`}
            className="action-btn action-call-btn"
            onClick={() =>
              void trackBusinessEvent(
                { businessId, eventType: "CALL_CLICK", source: "actions_bar" },
                getStoredAuth().token || undefined
              )
            }
          >
            <span className="btn-icon" aria-hidden="true">📞</span>
            <span className="btn-text">Call</span>
            <span className="btn-subtext">{phone}</span>
          </a>
        ) : (
          <button type="button" className="action-btn action-btn-disabled" disabled title="Phone number not provided">
            <span className="btn-icon" aria-hidden="true">📞</span>
            <span className="btn-text">No phone</span>
            <span className="btn-subtext">Unavailable</span>
          </button>
        )}

        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="action-btn action-btn-secondary"
          onClick={() =>
            void trackBusinessEvent(
              { businessId, eventType: "DIRECTIONS_CLICK", source: "actions_bar" },
              getStoredAuth().token || undefined
            )
          }
        >
          <span className="btn-icon" aria-hidden="true">🧭</span>
          <span className="btn-text">Directions</span>
          <span className="btn-subtext">Maps ↗</span>
        </a>

        <button
          type="button"
          className="action-btn action-btn-secondary"
          onClick={() => {
            setEnquirySubmitted(false);
            setEnquiryError("");
            setIsEnquireOpen(true);
          }}
        >
          <span className="btn-icon" aria-hidden="true">💬</span>
          <span className="btn-text">Enquire</span>
          <span className="btn-subtext">Message</span>
        </button>

        <button
          type="button"
          className={`action-btn action-save-btn ${isSaved ? "is-saved" : ""}`}
          onClick={() => void handleToggleSave()}
          aria-pressed={isSaved}
        >
          <span className="btn-icon" aria-hidden="true">{isSaved ? "♥" : "♡"}</span>
          <span className="btn-text">{isSaved ? "Saved" : "Save"}</span>
          <span className="btn-subtext">{isSaved ? "Saved" : "Bookmark"}</span>
        </button>

        <button
          type="button"
          className="action-btn action-btn-secondary"
          aria-expanded={isMoreOpen}
          onClick={() => setIsMoreOpen((v) => !v)}
        >
          <span className="btn-icon" aria-hidden="true">⋯</span>
          <span className="btn-text">More</span>
          <span className="btn-subtext">{isMoreOpen ? "Close" : "Options"}</span>
        </button>
      </div>

      {isMoreOpen && (
        <div
          className="sd-card"
          style={{
            marginTop: 10,
            padding: 10,
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          {email && (
            <a href={`mailto:${email}`} className="sd-btn sd-btn-secondary sd-btn-sm">
              Email
            </a>
          )}
          {formattedWebsite && (
            <a href={formattedWebsite} target="_blank" rel="noopener noreferrer" className="sd-btn sd-btn-secondary sd-btn-sm">
              Website ↗
            </a>
          )}
          <button
            type="button"
            className="sd-btn sd-btn-secondary sd-btn-sm"
            onClick={() => {
              handleShare();
              setIsMoreOpen(false);
            }}
          >
            Copy Share Link
          </button>
          {!isClaimed && (
            <button
              type="button"
              className="sd-btn sd-btn-secondary sd-btn-sm"
              onClick={() => {
                setIsMoreOpen(false);
                setClaimDone(false);
                setClaimError("");
                setIsClaimOpen(true);
              }}
            >
              Claim Business
            </button>
          )}
          <button
            type="button"
            className="sd-btn sd-btn-secondary sd-btn-sm"
            onClick={() => {
              setIsMoreOpen(false);
              setReportDone(false);
              setReportDetails("");
              setIsReportOpen(true);
            }}
          >
            Report Incorrect Info
          </button>
        </div>
      )}

      {copiedToast && (
        <div className="action-toast" role="status" aria-live="polite">
          <span>✓ Link copied to clipboard</span>
        </div>
      )}

      {/* Real PostgreSQL Enquiry Modal */}
      {isEnquireOpen && (
        <div className="sd-modal-overlay" onClick={() => setIsEnquireOpen(false)} role="dialog" aria-modal="true" aria-labelledby="enquire-modal-title">
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="sd-modal-head">
              <div>
                <p className="eyebrow">Direct Merchant Enquiry</p>
                <h2 id="enquire-modal-title">Message {businessName}</h2>
              </div>
              <button type="button" className="sd-modal-close" onClick={() => setIsEnquireOpen(false)} aria-label="Close enquiry modal">×</button>
            </div>

            {enquirySubmitted ? (
              <div className="sd-state-card" style={{ borderColor: "var(--sd-success-border)", background: "var(--sd-success-bg)" }}>
                <h3>Enquiry Sent!</h3>
                <p>
                  Your message has been delivered directly to <strong>{businessName}</strong>'s Merchant Inbox in PostgreSQL.
                </p>
                <div className="sd-state-actions">
                  {phone && (
                    <a href={`tel:${phone}`} className="sd-btn sd-btn-forest sd-btn-sm">📞 Call {phone}</a>
                  )}
                  <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setIsEnquireOpen(false)}>Done</button>
                </div>
              </div>
            ) : (
              <form className="sd-form-grid" onSubmit={handleEnquirySubmit}>
                {enquiryError && <div className="sd-state-card is-error"><p>{enquiryError}</p></div>}
                <div className="sd-field">
                  <label htmlFor="enq-name">Your Name *</label>
                  <input id="enq-name" className="sd-input" required value={enquiryName} onChange={(e) => setEnquiryName(e.target.value)} placeholder="Full name" />
                </div>
                <div className="sd-field">
                  <label htmlFor="enq-phone">Phone / Mobile (10-15 digits) *</label>
                  <input id="enq-phone" className="sd-input" required minLength={10} maxLength={15} value={enquiryPhone} onChange={(e) => setEnquiryPhone(e.target.value)} placeholder="9822012345" />
                </div>
                <div className="sd-field">
                  <label htmlFor="enq-note">Enquiry Message *</label>
                  <textarea id="enq-note" className="sd-textarea" required minLength={5} value={enquiryMessage} onChange={(e) => setEnquiryMessage(e.target.value)} placeholder="Ask about availability, pricing, menu, appointments, or wholesale MOQ…" />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="sd-btn sd-btn-secondary" onClick={() => setIsEnquireOpen(false)}>Cancel</button>
                  <button type="submit" className="sd-btn sd-btn-lime" disabled={enquiryLoading}>
                    {enquiryLoading ? "Sending…" : "Send Enquiry"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Report Incorrect Info Modal */}
      {isReportOpen && (
        <div className="sd-modal-overlay" onClick={() => setIsReportOpen(false)} role="dialog" aria-modal="true">
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="sd-modal-head">
              <h2>Report Incorrect Info</h2>
              <button type="button" className="sd-modal-close" onClick={() => setIsReportOpen(false)}>×</button>
            </div>
            {reportDone ? (
              <div className="sd-state-card is-info">
                <h3>Report Submitted</h3>
                <p>Thank you. Our moderation team will review "{businessName}" shortly.</p>
                <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setIsReportOpen(false)}>Close</button>
              </div>
            ) : (
              <form className="sd-form-grid" onSubmit={handleReportSubmit}>
                <div className="sd-field">
                  <label htmlFor="rep-reason">Issue Type</label>
                  <select id="rep-reason" className="sd-select" value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
                    <option value="Incorrect phone or address">Incorrect phone or address</option>
                    <option value="Business permanently closed">Business permanently closed</option>
                    <option value="Duplicate listing">Duplicate listing</option>
                    <option value="Wrong category or hours">Wrong category or hours</option>
                    <option value="Misleading or spam content">Misleading or spam content</option>
                  </select>
                </div>
                <div className="sd-field">
                  <label htmlFor="rep-details">Additional Details (optional)</label>
                  <textarea id="rep-details" className="sd-textarea" value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Describe what should be corrected..." />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="sd-btn sd-btn-secondary" onClick={() => setIsReportOpen(false)}>Cancel</button>
                  <button type="submit" className="sd-btn sd-btn-danger" disabled={reportLoading}>
                    {reportLoading ? "Submitting…" : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Claim Unclaimed Listing Modal */}
      {isClaimOpen && (
        <div className="sd-modal-overlay" onClick={() => setIsClaimOpen(false)} role="dialog" aria-modal="true">
          <div className="sd-modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="sd-modal-head">
              <h2>Claim "{businessName}"</h2>
              <button type="button" className="sd-modal-close" onClick={() => setIsClaimOpen(false)}>×</button>
            </div>
            {claimDone ? (
              <div className="sd-state-card is-info">
                <h3>Claim Submitted</h3>
                <p>An administrator will review your ownership evidence before transferring control.</p>
                <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setIsClaimOpen(false)}>Close</button>
              </div>
            ) : (
              <form className="sd-form-grid" onSubmit={handleClaimSubmit}>
                {claimError && <div className="sd-state-card is-error"><p>{claimError}</p></div>}
                <div className="sd-field">
                  <label htmlFor="claim-phone">Business Contact Number</label>
                  <input id="claim-phone" className="sd-input" value={claimPhone} onChange={(e) => setClaimPhone(e.target.value)} placeholder="Registered mobile" />
                </div>
                <div className="sd-field">
                  <label htmlFor="claim-note">Ownership Evidence *</label>
                  <textarea id="claim-note" className="sd-textarea" required minLength={10} value={claimNote} onChange={(e) => setClaimNote(e.target.value)} placeholder="Provide GSTIN / Shop Act / proprietor details verifying ownership..." />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button type="button" className="sd-btn sd-btn-secondary" onClick={() => setIsClaimOpen(false)}>Cancel</button>
                  <button type="submit" className="sd-btn sd-btn-lime">Submit Claim</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
