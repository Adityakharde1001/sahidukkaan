"use client";

import { useEffect, useState } from "react";
import type { BusinessPhoto } from "@/types/business";
import { getStoredAuth, hasRole } from "@/lib/auth";
import { resolveMediaUrl } from "@/lib/api";
import BusinessPhotoManager from "./BusinessPhotoManager";

interface BusinessHeroProps {
  businessId?: string;
  ownerId?: string;
  businessName: string;
  photos: BusinessPhoto[];
  isVerified: boolean;
}

export default function BusinessHero({
  businessId,
  ownerId,
  businessName,
  photos: initialPhotos = [],
  isVerified,
}: BusinessHeroProps) {
  const [photos, setPhotos] = useState<BusinessPhoto[]>(initialPhotos);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPhotoManagerOpen, setIsPhotoManagerOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isOwnerOrAdmin, setIsOwnerOrAdmin] = useState(false);

  useEffect(() => {
    setPhotos(initialPhotos);
  }, [initialPhotos]);

  useEffect(() => {
    const { user } = getStoredAuth();
    if (user && (hasRole(user, "ADMIN") || (ownerId && user.id === ownerId))) {
      setIsOwnerOrAdmin(true);
    } else {
      setIsOwnerOrAdmin(false);
    }
  }, [ownerId]);

  const activePhoto = photos[activeIndex] || photos[0];
  const activePhotoUrl = resolveMediaUrl(activePhoto?.url);
  const hasMultiplePhotos = photos.length > 1;

  function handlePhotosUpdated(updatedList: BusinessPhoto[]) {
    setPhotos(updatedList);
    if (activeIndex >= updatedList.length) {
      setActiveIndex(0);
    }
  }

  return (
    <>
      <section className="business-hero-container" aria-label="Business photos">
        <div className="hero-main-viewport">
          {activePhotoUrl ? (
            <img
              src={activePhotoUrl}
              alt={activePhoto.caption || `${businessName} photo ${activeIndex + 1}`}
              className="hero-main-image"
              onClick={() => setIsLightboxOpen(true)}
              style={{ cursor: "zoom-in" }}
            />
          ) : (
            <div className="hero-fallback-placeholder">
              <span className="hero-fallback-icon" aria-hidden="true">
                🏪
              </span>
              <span className="hero-fallback-text">{businessName}</span>
              <span className="hero-fallback-sub">SahiDukkaan Verified Place</span>
            </div>
          )}

          {/* Badges */}
          {isVerified && (
            <div className="hero-badge hero-verified-badge" role="status">
              <span className="badge-icon" aria-hidden="true">✓</span>
              <span>Verified Local Business</span>
            </div>
          )}

          {hasMultiplePhotos && (
            <div className="hero-badge hero-photo-count">
              <span>📷 {activeIndex + 1} / {photos.length}</span>
            </div>
          )}

          {/* Owner Manage Photos Action */}
          {isOwnerOrAdmin && businessId && (
            <button
              type="button"
              className="hero-badge hero-manage-photos-btn"
              onClick={() => setIsPhotoManagerOpen(true)}
              aria-label="Manage gallery photos"
              style={{
                top: 18,
                right: 18,
                background: "rgba(23, 23, 20, 0.85)",
                color: "white",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                padding: "8px 16px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              <span>📷</span>
              <span>Manage Photos</span>
            </button>
          )}
        </div>

        {/* Thumbnail Strip */}
        {hasMultiplePhotos && (
          <div className="hero-thumbnail-strip" role="tablist" aria-label="Photo thumbnails">
            {photos.map((photo, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={photo.id || index}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`View photo ${index + 1} of ${photos.length}`}
                  className={`hero-thumb-button ${isSelected ? "is-active" : ""}`}
                  onClick={() => setActiveIndex(index)}
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt={photo.caption || `Thumbnail ${index + 1}`}
                    className="hero-thumb-image"
                  />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Owner Photo Management Modal */}
      {businessId && isPhotoManagerOpen && (
        <BusinessPhotoManager
          businessId={businessId}
          businessName={businessName}
          initialPhotos={photos}
          isOpen={isPhotoManagerOpen}
          onClose={() => setIsPhotoManagerOpen(false)}
          onPhotosUpdated={handlePhotosUpdated}
        />
      )}

      {/* Lightbox Zoom Viewer */}
      {isLightboxOpen && activePhotoUrl && (
        <div
          className="photo-lightbox-overlay"
          onClick={() => setIsLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 120,
            background: "rgba(0,0,0,0.92)",
            display: "grid",
            placeItems: "center",
            padding: 24,
          }}
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="Close photo preview"
            style={{
              position: "absolute",
              top: 24,
              right: 24,
              background: "rgba(255,255,255,0.2)",
              color: "white",
              border: 0,
              borderRadius: "50%",
              width: 44,
              height: 44,
              fontSize: 24,
              cursor: "pointer",
            }}
          >
            ×
          </button>
          <img
            src={activePhotoUrl}
            alt={activePhoto.caption || businessName}
            style={{
              maxWidth: "92vw",
              maxHeight: "88vh",
              objectFit: "contain",
              borderRadius: 12,
              boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
