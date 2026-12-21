"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Business } from "@/types/business";
import { recordRecentBusiness } from "@/lib/saved";
import { resolveMediaUrl, trackBusinessEvent } from "@/lib/api";
import { getStoredAuth } from "@/lib/auth";
import { Tabs } from "@/components/ui/WorkspaceControls";
import BusinessHero from "./BusinessHero";
import BusinessHeader from "./BusinessHeader";
import BusinessActions from "./BusinessActions";
import BusinessAbout from "./BusinessAbout";
import BusinessServices from "./BusinessServices";
import BusinessHours from "./BusinessHours";
import BusinessLocation from "./BusinessLocation";
import BusinessReviews from "./BusinessReviews";
import BusinessTrustCard from "./BusinessTrustCard";
import BusinessStickyBar from "./BusinessStickyBar";

type ProfileSectionTab = "overview" | "services" | "photos" | "reviews";

export default function BusinessDetailClient({ business }: { business: Business }) {
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>("overview");
  const isVerified = business.verificationStatus === "VERIFIED";

  useEffect(() => {
    recordRecentBusiness(business);
    if (isVerified) {
      const { token } = getStoredAuth();
      void trackBusinessEvent(
        { businessId: business.id, eventType: "PROFILE_VIEW", source: "business_detail" },
        token || undefined
      );
    }
  }, [business, isVerified]);

  return (
    <main className="business-detail-page">
      <nav className="detail-top-nav" aria-label="Page navigation">
        <div className="detail-nav-container">
          <Link href="/explore" className="nav-back-link">
            <span aria-hidden="true">←</span>
            <span>Back</span>
          </Link>
        </div>
      </nav>

      <div className="detail-page-container">
        <BusinessHero
          businessId={business.id}
          ownerId={business.owner?.id}
          businessName={business.name}
          photos={business.photos}
          isVerified={isVerified}
        />

        <div style={{ marginTop: 18 }}>
          <BusinessHeader
            name={business.name}
            categoryName={business.subcategory?.category?.name}
            subcategoryName={business.subcategory?.name}
            area={business.area}
            city={business.city}
            avgRating={business.avgRating}
            reviewCount={business.reviewCount}
            hours={business.hours}
          />
        </div>

        <BusinessActions
          businessId={business.id}
          businessName={business.name}
          phone={business.phone}
          email={business.email}
          website={business.website}
          latitude={business.latitude}
          longitude={business.longitude}
          address={business.address}
          city={business.city}
          isClaimed={business.isClaimed}
        />

        <div style={{ marginTop: 20, marginBottom: 8 }}>
          <Tabs
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as ProfileSectionTab)}
            ariaLabel="Business profile sections"
            items={[
              { id: "overview", label: "Overview" },
              {
                id: "services",
                label: business.businessType === "FOOD" ? "Menu" : "Products & Services",
                count: business.services?.length || 0,
              },
              { id: "photos", label: "Photos", count: business.photos?.length || 0 },
              { id: "reviews", label: "Reviews & Info", count: business.reviewCount || business.reviews?.length || 0 },
            ]}
          />
        </div>

        <div className="business-detail-layout">
          <section className="detail-main-column">
            {activeTab === "overview" && (
              <BusinessAbout
                description={business.description}
                businessName={business.name}
                isVerified={isVerified}
                hasPhone={Boolean(business.phone)}
                hasHours={Boolean(business.hours && business.hours.length > 0)}
              />
            )}

            {(activeTab === "overview" || activeTab === "services") && (
              <BusinessServices
                businessId={business.id}
                businessName={business.name}
                businessType={business.businessType}
                supportsOrdering={business.supportsOrdering}
                supportsBookings={business.supportsBookings}
                services={business.services}
              />
            )}

            {activeTab === "photos" && (
              <article className="detail-card">
                <div className="card-header">
                  <h2 className="card-title">Photos ({business.photos?.length || 0})</h2>
                </div>
                {business.photos && business.photos.length > 0 ? (
                  <div className="sd-grid-3">
                    {business.photos.map((photo, idx) => (
                      <div key={photo.id || idx} style={{ borderRadius: 12, overflow: "hidden", border: "1px solid var(--sd-border)", background: "var(--sd-bg)" }}>
                        <img
                          src={resolveMediaUrl(photo.url)}
                          alt={photo.caption || `${business.name} photo ${idx + 1}`}
                          style={{ width: "100%", height: 180, objectFit: "cover", display: "block" }}
                        />
                        {photo.caption && (
                          <p style={{ margin: 0, padding: "8px 10px", fontSize: 12, color: "var(--sd-muted)" }}>{photo.caption}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted" style={{ margin: 0, fontSize: 14 }}>
                    No photos uploaded yet.
                  </p>
                )}
              </article>
            )}

            {(activeTab === "overview" || activeTab === "reviews") && (
              <BusinessReviews
                businessId={business.id}
                ownerId={business.owner?.id}
                businessName={business.name}
                initialReviews={business.reviews}
                avgRating={business.avgRating}
                reviewCount={business.reviewCount}
              />
            )}

            {activeTab === "reviews" && (
              <article className="detail-card">
                <div className="card-header">
                  <h2 className="card-title">Business Information</h2>
                </div>
                <div style={{ display: "grid", gap: 10, fontSize: 14 }}>
                  {business.phone && <div><strong>Phone:</strong> {business.phone}</div>}
                  {business.email && <div><strong>Email:</strong> {business.email}</div>}
                  {business.website && <div><strong>Website:</strong> {business.website}</div>}
                  {business.gstNumber && <div><strong>GSTIN:</strong> <span className="sd-mono">{business.gstNumber}</span></div>}
                  {business.fssaiNumber && <div><strong>FSSAI Licence:</strong> <span className="sd-mono">{business.fssaiNumber}</span></div>}
                  <div><strong>Service Areas:</strong> {[business.area, business.city, business.state].filter(Boolean).join(", ")}</div>
                  {business.branches && business.branches.length > 0 && (
                    <div>
                      <strong>Branches ({business.branches.length}):</strong>
                      <ul style={{ margin: "6px 0 0", paddingLeft: 18, display: "grid", gap: 4 }}>
                        {business.branches.map((br) => (
                          <li key={br.id}>
                            <strong>{br.name}</strong>{br.isPrimary ? " (Primary)" : ""} — {[br.address, br.area, br.city, br.pincode].filter(Boolean).join(", ")}
                            {br.phone ? ` · ${br.phone}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </article>
            )}
          </section>

          <aside className="detail-sidebar-column">
            <BusinessHours hours={business.hours} />

            <BusinessLocation
              businessName={business.name}
              address={business.address}
              area={business.area}
              city={business.city}
              state={business.state}
              pincode={business.pincode}
              latitude={business.latitude}
              longitude={business.longitude}
            />

            <BusinessTrustCard
              businessName={business.name}
              verificationStatus={business.verificationStatus}
              verifiedAt={business.verifiedAt}
              reviewCount={business.reviewCount}
              ownerName={business.owner?.fullName}
            />
          </aside>
        </div>
      </div>

      <BusinessStickyBar
        businessName={business.name}
        phone={business.phone}
        latitude={business.latitude}
        longitude={business.longitude}
        address={business.address}
        city={business.city}
      />
    </main>
  );
}

