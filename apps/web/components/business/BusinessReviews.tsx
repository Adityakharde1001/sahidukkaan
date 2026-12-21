"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getStoredAuth, hasRole, type AuthUser } from "@/lib/auth";
import { createReview, replyToReview, submitReport } from "@/lib/api";
import type { Review } from "@/types/business";

interface BusinessReviewsProps {
  businessId: string;
  ownerId?: string;
  businessName: string;
  initialReviews: Review[];
  avgRating: number;
  reviewCount: number;
}

export default function BusinessReviews({
  businessId,
  ownerId,
  businessName,
  initialReviews = [],
  avgRating,
  reviewCount,
}: BusinessReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [ratingVal, setRatingVal] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replySaving, setReplySaving] = useState(false);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const auth = getStoredAuth();
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const isOwner = Boolean(user && ownerId && user.id === ownerId);
  const canReply = Boolean(user && token && (isOwner || hasRole(user, "ADMIN")));

  const currentScore =
    reviews.length > 0
      ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
      : avgRating;

  const currentCount = reviews.length > 0 ? reviews.length : reviewCount;

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setErrorMsg("Please log in to write a review.");
      return;
    }
    if (ratingVal < 1 || ratingVal > 5) {
      setErrorMsg("Please select a rating between 1 and 5 stars.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const createdReview = await createReview(
        businessId,
        { rating: ratingVal, comment: comment.trim() || undefined },
        token
      );
      const fullNewReview: Review = {
        ...createdReview,
        user: createdReview.user || {
          id: user?.id || "me",
          fullName: user?.fullName || "You",
        },
      };
      setReviews([fullNewReview, ...reviews]);
      setComment("");
      setRatingVal(5);
      setSuccessMsg("Thank you! Your review has been published.");
      setFormOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit your review.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleMerchantReply(e: React.FormEvent, reviewId: string) {
    e.preventDefault();
    if (!token || !replyText.trim()) return;
    setReplySaving(true);
    try {
      const updated = await replyToReview(businessId, reviewId, replyText.trim(), token);
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? updated : r)));
      setReplyOpenId(null);
      setReplyText("");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to publish merchant response.");
    } finally {
      setReplySaving(false);
    }
  }

  async function handleReportReview(reviewId: string) {
    try {
      await submitReport(
        {
          targetType: "REVIEW",
          reviewId,
          reason: "Inappropriate or abusive customer review",
        },
        token || undefined
      );
      setReportedIds((prev) => ({ ...prev, [reviewId]: true }));
    } catch {
      // Non-fatal
    }
  }

  function formatDate(dateStr: string): string {
    try {
      return new Date(dateStr).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return dateStr;
    }
  }

  function getInitials(name: string): string {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }

  return (
    <article className="detail-card business-reviews-card" id="reviews">
      <div className="card-header reviews-card-header">
        <div>
          <h2 className="card-title">Customer Reviews</h2>
          <p className="card-subtitle">Verified local community feedback</p>
        </div>

        {!formOpen && !isOwner && (
          <button
            type="button"
            className="write-review-toggle-btn"
            onClick={() => {
              setFormOpen(true);
              setErrorMsg("");
              setSuccessMsg("");
            }}
          >
            ✍ Write a Review
          </button>
        )}
      </div>

      <div className="reviews-score-banner">
        <div className="score-main">
          <span className="score-number">
            {currentCount > 0 ? currentScore.toFixed(1) : "New"}
          </span>
          <div className="score-meta">
            <div className="score-stars">{"★★★★★".slice(0, Math.round(currentScore || 5))}</div>
            <span className="score-count-label">
              Based on {currentCount} {currentCount === 1 ? "review" : "reviews"}
            </span>
          </div>
        </div>

        <div className="score-prompt">
          <p>{isOwner ? "Your customer trust score" : `Have you visited ${businessName}?`}</p>
          <small>
            {isOwner
              ? "Owners cannot review their own listing, and can reply directly to customer feedback below."
              : "Share your honest experience to help your community discover better places."}
          </small>
        </div>
      </div>

      {successMsg && (
        <div className="review-alert success" role="status">
          <span>✓ {successMsg}</span>
        </div>
      )}

      {formOpen && !isOwner && (
        <form className="write-review-form" onSubmit={handleReviewSubmit}>
          <div className="form-header">
            <h3>Write your review for {businessName}</h3>
            <button
              type="button"
              className="form-close-btn"
              onClick={() => setFormOpen(false)}
              aria-label="Cancel review"
            >
              ×
            </button>
          </div>

          {!token && (
            <div className="review-auth-notice">
              <span>You need an account to write a review. </span>
              <Link href="/login" className="login-link">Sign in to continue →</Link>
            </div>
          )}

          <div className="rating-picker-group">
            <label id="rating-picker-label">Your Rating:</label>
            <div className="rating-stars-interactive" role="radiogroup" aria-labelledby="rating-picker-label">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = (hoverRating ?? ratingVal) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={ratingVal === star}
                    className={`star-pick-btn ${active ? "is-lit" : ""}`}
                    onClick={() => setRatingVal(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  >
                    ★
                  </button>
                );
              })}
              <span className="rating-text-feedback">
                {ratingVal === 5 && "Excellent"}
                {ratingVal === 4 && "Very Good"}
                {ratingVal === 3 && "Average"}
                {ratingVal === 2 && "Needs Improvement"}
                {ratingVal === 1 && "Poor Experience"}
              </span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="review-comment">Your Feedback (Optional):</label>
            <textarea
              id="review-comment"
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What did you like? Service quality, cleanliness, speed, pricing..."
              maxLength={1000}
            />
            <small className="char-counter">{comment.length} / 1000</small>
          </div>

          {errorMsg && (
            <div className="review-alert error" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="form-actions-row">
            <button type="button" className="btn-cancel" onClick={() => setFormOpen(false)}>Cancel</button>
            <button type="submit" disabled={isSubmitting || !token} className="btn-submit-review">
              {isSubmitting ? "Publishing…" : "Publish Review"}
            </button>
          </div>
        </form>
      )}

      <div className="reviews-list-container">
        {reviews.length === 0 ? (
          <div className="empty-reviews-prompt">
            <span className="empty-reviews-icon">💬</span>
            <p>No reviews yet for {businessName}.</p>
            <small>Be the first to share your experience with neighbours!</small>
          </div>
        ) : (
          <div className="reviews-feed">
            {reviews.map((rev) => (
              <div key={rev.id} className="review-card-item">
                <div className="review-card-top">
                  <div className="reviewer-profile">
                    <div className="reviewer-avatar" aria-hidden="true">
                      {getInitials(rev.user?.fullName || "User")}
                    </div>
                    <div>
                      <strong className="reviewer-name">{rev.user?.fullName || "SahiDukkaan User"}</strong>
                      <span className="review-date">{formatDate(rev.createdAt)}</span>
                    </div>
                  </div>
                  <div className="review-stars-pill" aria-label={`Rating: ${rev.rating} stars`}>
                    ★ {rev.rating}.0
                  </div>
                </div>

                {rev.comment && <p className="review-comment-body">{rev.comment}</p>}

                {rev.merchantReply && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "var(--sd-bg)",
                      border: "1px solid var(--sd-border)",
                      fontSize: 13,
                    }}
                  >
                    <strong style={{ display: "block", fontSize: 12, color: "var(--sd-forest)", marginBottom: 4 }}>
                      Response from {businessName}
                    </strong>
                    <span>{rev.merchantReply}</span>
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                  {canReply && (
                    <button
                      type="button"
                      className="sd-btn sd-btn-secondary sd-btn-sm"
                      onClick={() => {
                        setReplyOpenId(replyOpenId === rev.id ? null : rev.id);
                        setReplyText(rev.merchantReply || "");
                      }}
                    >
                      {rev.merchantReply ? "Edit Merchant Reply" : "Reply as Merchant"}
                    </button>
                  )}

                  {!reportedIds[rev.id] ? (
                    <button
                      type="button"
                      style={{ background: "none", border: 0, fontSize: 12, color: "var(--sd-muted)", cursor: "pointer", padding: 0 }}
                      onClick={() => void handleReportReview(rev.id)}
                    >
                      ⚑ Report review
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: "var(--sd-muted)" }}>✓ Reported</span>
                  )}
                </div>

                {replyOpenId === rev.id && (
                  <form onSubmit={(e) => void handleMerchantReply(e, rev.id)} style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    <textarea
                      className="sd-textarea"
                      rows={2}
                      required
                      minLength={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a polite public response to this review..."
                    />
                    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                      <button type="button" className="sd-btn sd-btn-secondary sd-btn-sm" onClick={() => setReplyOpenId(null)}>Cancel</button>
                      <button type="submit" className="sd-btn sd-btn-lime sd-btn-sm" disabled={replySaving}>
                        {replySaving ? "Saving…" : "Publish Reply"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
