import React from "react";

interface BusinessAboutProps {
  description?: string | null;
  businessName: string;
  isVerified: boolean;
  hasPhone: boolean;
  hasHours: boolean;
}

export default function BusinessAbout({
  description,
  businessName,
}: BusinessAboutProps) {
  return (
    <article className="detail-card business-about-card">
      <div className="card-header">
        <h2 className="card-title">About {businessName}</h2>
      </div>

      <div className="card-body">
        {description ? (
          <p className="about-text">{description}</p>
        ) : (
          <p className="about-text text-muted">
            Contact {businessName} directly for enquiries, pricing, or availability.
          </p>
        )}
      </div>
    </article>
  );
}
