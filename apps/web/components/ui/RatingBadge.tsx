interface RatingBadgeProps {
  avgRating?: number | null;
  reviewCount?: number | null;
  compact?: boolean;
}

export default function RatingBadge({
  avgRating,
  reviewCount = 0,
  compact = false,
}: RatingBadgeProps) {
  const numericRating = Number(avgRating ?? 0);
  const count = Number(reviewCount ?? 0);
  const hasReviews = count > 0 && numericRating > 0;

  return (
    <span
      className="sd-rating-pill"
      aria-label={
        hasReviews
          ? `Rated ${numericRating.toFixed(1)} out of 5 from ${count} reviews`
          : "New listing — no customer reviews yet"
      }
    >
      <span className="sd-star" aria-hidden="true">
        ★
      </span>
      <span>{hasReviews ? numericRating.toFixed(1) : "New"}</span>
      {count > 0 && (
        <span className="sd-rating-count">
          ({count}
          {!compact ? (count === 1 ? " review" : " reviews") : ""})
        </span>
      )}
    </span>
  );
}

