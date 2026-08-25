import { notFound } from "next/navigation";
import Link from "next/link";
import { getBusinessDetail } from "@/lib/api";
import type { Business } from "@/types/business";
import "./business-detail.css";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  try {
    const { id } = await params;
    const business = await getBusinessDetail(id);
    return {
      title: `${business.name} - SahiDukkaan`,
      description: business.description || `Discover ${business.name} on SahiDukkaan`,
    };
  } catch {
    return {
      title: "Business Not Found - SahiDukkaan",
      description: "The business you're looking for could not be found.",
    };
  }
}

export default async function BusinessDetailPage({ params }: Props) {
  const { id } = await params;
  let business: Business;

  try {
    business = await getBusinessDetail(id);
  } catch (error) {
    notFound();
  }

  const primaryPhoto = business.photos?.find((p) => p.isPrimary) || business.photos?.[0];
  const dayOfWeekOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  const sortedHours = [...(business.hours || [])].sort(
    (a, b) => dayOfWeekOrder.indexOf(a.dayOfWeek) - dayOfWeekOrder.indexOf(b.dayOfWeek)
  );

  return (
    <main className="business-detail">
      {/* Header/Navigation */}
      <header className="detail-header">
        <div className="detail-header-container">
          <Link href="/" className="back-button">
            ← Back to search
          </Link>
        </div>
      </header>

      {/* Hero / Photo Section */}
      <section className="detail-hero">
        <div className="hero-image-container">
          {primaryPhoto?.url ? (
            <img src={primaryPhoto.url} alt={business.name} className="hero-image" />
          ) : (
            <div className="hero-image-placeholder">SahiDukkaan</div>
          )}
          {business.verificationStatus === "VERIFIED" && (
            <div className="hero-verification-badge">✓ Verified business</div>
          )}
        </div>
      </section>

      {/* Business Info Header */}
      <section className="detail-content">
        <div className="info-header">
          <div className="info-header-title">
            <h1>{business.name}</h1>
            <p className="business-category">
              {business.subcategory?.category?.name || business.subcategory?.name || "Local place"}
            </p>
          </div>

          <div className="info-header-meta">
            <div className="rating-section">
              <div className="rating-stars">
                ★ {business.avgRating > 0 ? Number(business.avgRating).toFixed(1) : "New"}
              </div>
              {business.reviewCount > 0 && (
                <p className="review-count">{business.reviewCount} review{business.reviewCount !== 1 ? "s" : ""}</p>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="quick-actions">
          {business.phone && (
            <a href={`tel:${business.phone}`} className="action-button action-call">
              📞 Call
            </a>
          )}
          {(business.latitude || business.longitude) && (
            <a
              href={`https://maps.google.com/?q=${business.latitude},${business.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="action-button action-directions"
            >
              📍 Get directions
            </a>
          )}
          {business.website && (
            <a href={business.website} target="_blank" rel="noopener noreferrer" className="action-button action-website">
              🌐 Website
            </a>
          )}
        </div>

        {/* About Section */}
        {business.description && (
          <section className="detail-section">
            <h2 className="section-title">About this place</h2>
            <p className="section-text">{business.description}</p>
          </section>
        )}

        {/* Location Section */}
        <section className="detail-section">
          <h2 className="section-title">Location</h2>
          <div className="location-info">
            <p className="address">{business.address}</p>
            {business.area && <p className="area">{business.area}</p>}
            {(business.city || business.state || business.pincode) && (
              <p className="city-state">
                {business.city}
                {business.state && `, ${business.state}`}
                {business.pincode && ` - ${business.pincode}`}
              </p>
            )}
          </div>
        </section>

        {/* Services Section */}
        {business.services && business.services.length > 0 && (
          <section className="detail-section">
            <h2 className="section-title">Services</h2>
            <div className="services-list">
              {business.services.map((service) => (
                <div key={service.id} className="service-item">
                  <div className="service-header">
                    <h3 className="service-name">{service.name}</h3>
                    {service.price && <span className="service-price">₹{Number(service.price).toFixed(0)}</span>}
                  </div>
                  {service.description && <p className="service-description">{service.description}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Operating Hours Section */}
        {sortedHours && sortedHours.length > 0 && (
          <section className="detail-section">
            <h2 className="section-title">Operating hours</h2>
            <div className="hours-list">
              {sortedHours.map((hour) => (
                <div key={hour.id} className="hour-item">
                  <span className="day-name">{formatDayOfWeek(hour.dayOfWeek)}</span>
                  <span className="time-range">
                    {hour.isClosed ? "Closed" : `${formatTime(hour.openTime)} – ${formatTime(hour.closeTime)}`}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Reviews Section */}
        {business.reviews && business.reviews.length > 0 && (
          <section className="detail-section">
            <h2 className="section-title">
              Reviews <span className="review-summary">★ {Number(business.avgRating).toFixed(1)} · {business.reviewCount} review{business.reviewCount !== 1 ? "s" : ""}</span>
            </h2>
            <div className="reviews-list">
              {business.reviews.map((review) => (
                <div key={review.id} className="review-item">
                  <div className="review-header">
                    <span className="reviewer-name">{review.user.fullName}</span>
                    <span className="review-rating">★ {review.rating}</span>
                  </div>
                  {review.comment && <p className="review-comment">{review.comment}</p>}
                  <p className="review-date">{formatDate(review.createdAt)}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Contact Info */}
        {(business.email || business.phone) && (
          <section className="detail-section detail-section-contact">
            <h2 className="section-title">Contact</h2>
            <div className="contact-info">
              {business.phone && (
                <p>
                  <strong>Phone:</strong>{" "}
                  <a href={`tel:${business.phone}`}>{business.phone}</a>
                </p>
              )}
              {business.email && (
                <p>
                  <strong>Email:</strong>{" "}
                  <a href={`mailto:${business.email}`}>{business.email}</a>
                </p>
              )}
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

function formatDayOfWeek(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: "Monday",
    TUESDAY: "Tuesday",
    WEDNESDAY: "Wednesday",
    THURSDAY: "Thursday",
    FRIDAY: "Friday",
    SATURDAY: "Saturday",
    SUNDAY: "Sunday",
  };
  return dayMap[day] || day;
}

function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}
