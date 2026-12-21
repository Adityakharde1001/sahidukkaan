import Link from "next/link";
import StatusBadge from "@/components/ui/StatusBadge";

import type { VerificationStatus } from "@/types/business";

interface BusinessTrustCardProps {
  businessName: string;
  verificationStatus: VerificationStatus;
  verifiedAt?: string | null;
  reviewCount: number;
  ownerName?: string | null;
}

export default function BusinessTrustCard({
  businessName,
  verificationStatus,
  verifiedAt,
  reviewCount,
  ownerName,
}: BusinessTrustCardProps) {
  return (
    <article className="detail-card business-trust-card">
      <div className="card-header">
        <h2 className="card-title">Trust & Verification</h2>
        <StatusBadge
          variant={
            verificationStatus === "VERIFIED"
              ? "verified"
              : verificationStatus === "REJECTED" || verificationStatus === "SUSPENDED"
              ? "rejected"
              : "pending"
          }
        >
          {verificationStatus}
        </StatusBadge>
      </div>

      <div className="trust-content" style={{ display: "grid", gap: 10, fontSize: 13 }}>
        <p style={{ margin: 0, color: "var(--sd-text-secondary)", lineHeight: 1.5 }}>
          {verificationStatus === "VERIFIED"
            ? `Verified local business${verifiedAt ? ` (${new Date(verifiedAt).toLocaleDateString("en-IN")})` : ""}.`
            : verificationStatus === "SUSPENDED"
            ? "Temporarily suspended from public discovery pending moderation review."
            : verificationStatus === "REJECTED"
            ? "Listing did not pass verification checks."
            : verificationStatus === "SUBMITTED"
            ? "Submitted listing awaiting document upload and verification review."
            : "Pending verification review."}
        </p>

        {reviewCount > 0 && (
          <p style={{ margin: 0, color: "var(--sd-muted)" }}>
            {reviewCount} community {reviewCount === 1 ? "review" : "reviews"}
          </p>
        )}

        {ownerName && (
          <p style={{ margin: 0, color: "var(--sd-muted)" }}>
            Managed by <strong style={{ color: "var(--sd-text)" }}>{ownerName}</strong>
          </p>
        )}

        <div className="trust-claim-box" style={{ marginTop: 4 }}>
          <p>Own {businessName}?</p>
          <Link href="/merchant" className="trust-claim-link">
            Manage in Merchant Hub →
          </Link>
        </div>
      </div>
    </article>
  );
}
