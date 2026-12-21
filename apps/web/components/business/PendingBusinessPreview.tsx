"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ApiError, getBusinessDetail } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import type { Business } from "@/types/business";
import { LoadingState } from "@/components/ui/StateCards";
import StatusBadge from "@/components/ui/StatusBadge";
import BusinessDetailClient from "./BusinessDetailClient";

export default function PendingBusinessPreview({ businessId }: { businessId: string }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [status, setStatus] = useState<"loading" | "not_found" | "error" | "ready">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const { token } = getStoredAuth();
    if (!token) {
      setStatus("not_found");
      return;
    }

    void getBusinessDetail(businessId, token)
      .then((res) => {
        setBusiness(res);
        setStatus("ready");
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) {
          setStatus("not_found");
        } else {
          setStatus("error");
          setErrorMsg(err instanceof Error ? err.message : "Could not load business preview");
        }
      });
  }, [businessId]);

  if (status === "loading") {
    return (
      <main className="sd-page">
        <div className="sd-container" style={{ maxWidth: 720 }}>
          <LoadingState
            title="Checking listing visibility…"
            description="Public profiles are visible only after verification. Checking if your account owns this listing."
          />
        </div>
      </main>
    );
  }

  if (status === "ready" && business) {
    const isRejected = business.verificationStatus === "REJECTED";
    const isSuspended = business.verificationStatus === "SUSPENDED";
    const isDanger = isRejected || isSuspended;
    return (
      <>
        <div className="sd-container" style={{ marginTop: 16 }}>
          <div
            className={`sd-state-card ${isDanger ? "is-error" : "is-warning"}`}
            role="status"
            style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}
          >
            <div>
              <strong style={{ display: "block", fontSize: 14 }}>
                {isSuspended
                  ? "Suspended Listing Preview (Hidden from Public)"
                  : isRejected
                  ? "Rejected Listing Preview (Hidden from Public)"
                  : business.verificationStatus === "SUBMITTED"
                  ? "Submitted Listing Draft (Hidden from Public)"
                  : "Pending Verification Preview (Hidden from Public)"}
              </strong>
              <span style={{ fontSize: 13 }}>
                {isSuspended && business.suspensionReason
                  ? `Suspension reason: ${business.suspensionReason}`
                  : isRejected && business.rejectionReason
                  ? `Reviewer reason: ${business.rejectionReason}`
                  : "This page is currently visible only to you, authorised staff, and SahiDukkaan administrators."}
              </span>
            </div>
            <StatusBadge variant={isDanger ? "rejected" : "pending"}>
              {business.verificationStatus}
            </StatusBadge>
          </div>
        </div>
        <BusinessDetailClient business={business} />
      </>
    );
  }

  if (status === "error") {
    return (
      <main className="sd-page">
        <div className="sd-container" style={{ maxWidth: 720 }}>
          <div className="sd-state-card is-error">
            <h3>Unable to Load Business Profile</h3>
            <p>{errorMsg}</p>
            <div className="sd-state-actions">
              <Link href="/explore" className="sd-btn sd-btn-forest sd-btn-sm">
                ← Back to Explore
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="sd-page">
      <div className="sd-container" style={{ maxWidth: 720 }}>
        <div className="sd-state-card">
          <h3>Business Listing Not Available</h3>
          <p>
            This listing either does not exist, has been deactivated, or is still awaiting administrative verification before appearing publicly.
          </p>
          <div className="sd-state-actions">
            <Link href="/explore" className="sd-btn sd-btn-lime sd-btn-sm">
              Explore Verified Businesses
            </Link>
            <Link href="/merchant" className="sd-btn sd-btn-secondary sd-btn-sm">
              Merchant Workspace
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

