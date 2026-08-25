import type { BusinessSearchResponse, Business } from "@/types/business";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function searchBusinesses(query: string, page = 1) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: "12",
  });

  if (query.trim()) params.set("search", query.trim());

  const response = await fetch(`${API_URL}/api/businesses?${params.toString()}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`SahiDukkaan API returned ${response.status}`);
  }

  return (await response.json()) as BusinessSearchResponse;
}

export async function getBusinessDetail(id: string) {
  const response = await fetch(`${API_URL}/api/businesses/${id}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`SahiDukkaan API returned ${response.status}`);
  }

  return (await response.json()) as Business;
}
