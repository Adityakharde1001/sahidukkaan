import Link from "next/link";
import { ApiError, getBusinessDetail } from "@/lib/api";
import type { Business } from "@/types/business";
import BusinessDetailClient from "@/components/business/BusinessDetailClient";
import PendingBusinessPreview from "@/components/business/PendingBusinessPreview";
import "./business-detail.css";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  try {
    const { id } = await params;
    const business = await getBusinessDetail(id);
    const category = business.subcategory?.category?.name || business.subcategory?.name || "Local Business";
    const location = [business.area, business.city].filter(Boolean).join(", ");

    return {
      title: `${business.name} — ${category} in ${location || "Your City"} | SahiDukkaan`,
      description:
        business.description ||
        `Discover ${business.name}, a ${category} on SahiDukkaan. View contact details, operating hours, services and reviews.`,
    };
  } catch {
    return {
      title: "Business Profile — SahiDukkaan",
      description: "View verified local business profiles on SahiDukkaan.",
    };
  }
}

export default async function BusinessDetailPage({ params }: Props) {
  const { id } = await params;
  let business: Business | null = null;
  let isNotFound = false;
  let apiUnavailableMessage = "";

  try {
    business = await getBusinessDetail(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      isNotFound = true;
    } else {
      apiUnavailableMessage =
        err instanceof Error
          ? err.message
          : "The SahiDukkaan API server is currently unreachable.";
    }
  }

  if (isNotFound) {
    return <PendingBusinessPreview businessId={id} />;
  }

  if (!business) {
    return (
      <main className="sd-page">
        <div className="sd-container" style={{ maxWidth: 720 }}>
          <div className="sd-state-card is-warning">
            <h3>Unable to Load Business Profile</h3>
            <p>{apiUnavailableMessage || "Could not connect to SahiDukkaan backend API."}</p>
            <div className="sd-state-actions">
              <Link href="/explore" className="sd-btn sd-btn-forest sd-btn-sm">
                ← Back to Explore
              </Link>
              <Link href={`/business/${id}`} className="sd-btn sd-btn-secondary sd-btn-sm">
                Retry
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return <BusinessDetailClient business={business} />;
}
