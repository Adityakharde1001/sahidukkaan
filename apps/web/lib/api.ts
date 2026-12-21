import type {
  AuditLogEntry,
  Business,
  BusinessBranch,
  BusinessEnquiry,
  BusinessMember,
  BusinessPhoto,
  BusinessSearchResponse,
  BusinessType,
  DocumentType,
  Review,
  SearchSuggestionsResponse,
  VerificationDocument,
} from "@/types/business";
import type { AuthResponse, AuthUser } from "./auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type { AuthUser, AuthResponse };

export class ApiError extends Error {
  status: number;
  code: string;
  isNetworkError: boolean;

  constructor(message: string, options: { status?: number; code?: string; isNetworkError?: boolean } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "API_ERROR";
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  if (url.startsWith("/")) {
    return `${API_URL}${url}`;
  }
  return `${API_URL}/${url}`;
}

export type LoginInput = {
  email: string;
  password: string;
};

export type SignupInput = LoginInput & {
  fullName: string;
  phone?: string;
};

export type CreateReviewInput = {
  rating: number;
  comment?: string;
};

async function parseErrorResponse(response: Response, fallbackMessage: string): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: unknown; code?: unknown };
  } | null;

  const message =
    typeof body?.error?.message === "string" && body.error.message.trim()
      ? body.error.message
      : fallbackMessage;

  const code =
    typeof body?.error?.code === "string" && body.error.code.trim()
      ? body.error.code
      : `HTTP_${response.status}`;

  return new ApiError(message, {
    status: response.status,
    code,
    isNetworkError: response.status === 503 || code === "DATABASE_UNAVAILABLE",
  });
}

async function safeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new ApiError(
      err instanceof Error ? `Unable to reach SahiDukkaan API (${err.message})` : "Unable to reach SahiDukkaan API.",
      { status: 0, code: "NETWORK_UNAVAILABLE", isNetworkError: true }
    );
  }
}

export async function checkApiHealth(): Promise<{ reachable: boolean; timestamp?: string }> {
  try {
    const res = await fetch(`${API_URL}/health`, { cache: "no-store" });
    if (!res.ok) return { reachable: false };
    const data = (await res.json()) as { status?: string; timestamp?: string };
    return { reachable: data?.status === "ok", timestamp: data?.timestamp };
  } catch {
    return { reachable: false };
  }
}

async function requestAuth<TInput>(path: string, input: TInput): Promise<AuthResponse> {
  const response = await safeFetch(`${API_URL}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `SahiDukkaan API returned ${response.status}`);
  }

  return (await response.json()) as AuthResponse;
}

export function login(input: LoginInput) {
  return requestAuth("login", input);
}

export function signup(input: SignupInput) {
  return requestAuth("signup", input);
}

export type UpdateProfileInput = {
  fullName?: string;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  preferredLanguage?: "en" | "hi" | "mr";
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

export async function getMe(token: string): Promise<AuthResponse> {
  const response = await safeFetch(`${API_URL}/api/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to verify session (${response.status})`);
  }

  return (await response.json()) as AuthResponse;
}

export async function updateMe(input: UpdateProfileInput, token: string): Promise<{ user: AuthUser }> {
  const response = await safeFetch(`${API_URL}/api/auth/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update profile (${response.status})`);
  }

  return (await response.json()) as { user: AuthUser };
}

export async function changePassword(input: ChangePasswordInput, token: string): Promise<AuthResponse> {
  const response = await safeFetch(`${API_URL}/api/auth/change-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to change password (${response.status})`);
  }

  return (await response.json()) as AuthResponse;
}

export async function logoutSession(token: string): Promise<void> {
  try {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Clearing local session proceeds even if backend is temporarily unreachable
  }
}

export type SearchBusinessesOptions = {
  search?: string;
  subcategoryId?: string;
  subcategorySlug?: string;
  categorySlug?: string;
  businessType?: BusinessType;
  city?: string;
  minRating?: number;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: "relevance" | "nearest" | "rating" | "reviews" | "newest";
  page?: number;
  pageSize?: number;
};

export async function searchBusinesses(
  queryOrOptions: string | SearchBusinessesOptions = "",
  page = 1
) {
  const options: SearchBusinessesOptions =
    typeof queryOrOptions === "string"
      ? { search: queryOrOptions, page }
      : queryOrOptions;

  const params = new URLSearchParams({
    page: String(options.page || 1),
    pageSize: String(options.pageSize || 12),
  });

  if (options.search?.trim()) params.set("search", options.search.trim());
  if (options.subcategoryId) params.set("subcategoryId", options.subcategoryId);
  if (options.subcategorySlug?.trim()) params.set("subcategorySlug", options.subcategorySlug.trim());
  if (options.categorySlug?.trim()) params.set("categorySlug", options.categorySlug.trim());
  if (options.businessType) params.set("businessType", options.businessType);
  if (options.city?.trim()) params.set("city", options.city.trim());
  if (options.minRating != null && options.minRating > 0) {
    params.set("minRating", String(options.minRating));
  }
  if (typeof options.lat === "number" && typeof options.lng === "number") {
    params.set("lat", String(options.lat));
    params.set("lng", String(options.lng));
  }
  if (typeof options.radiusKm === "number" && options.radiusKm > 0) {
    params.set("radiusKm", String(options.radiusKm));
  }
  if (options.sort) {
    params.set("sort", options.sort);
  }

  const response = await safeFetch(`${API_URL}/api/businesses?${params.toString()}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `SahiDukkaan API returned ${response.status}`);
  }

  return (await response.json()) as BusinessSearchResponse;
}

export async function getMyBusinesses(token: string): Promise<Business[]> {
  const response = await safeFetch(`${API_URL}/api/businesses/mine`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load your businesses (${response.status})`);
  }

  return (await response.json()) as Business[];
}

export async function getBusinessDetail(id: string, token?: string) {
  const response = await safeFetch(`${API_URL}/api/businesses/${id}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `SahiDukkaan API returned ${response.status}`);
  }

  return (await response.json()) as Business;
}

export async function createReview(
  businessId: string,
  input: CreateReviewInput,
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/reviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit review (${response.status})`);
  }

  return (await response.json()) as Review;
}

export async function listBusinessReviews(businessId: string): Promise<Review[]> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/reviews`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load reviews (${response.status})`);
  }

  return (await response.json()) as Review[];
}

export type Subcategory = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  categoryId: string;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon?: string | null;
  subcategories: Subcategory[];
};

export async function getCategories(): Promise<Category[]> {
  const response = await safeFetch(`${API_URL}/api/categories`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to fetch categories (${response.status})`);
  }

  return (await response.json()) as Category[];
}

export type CreateBusinessPayload = {
  name: string;
  description?: string;
  subcategoryId: string;
  businessType?: BusinessType;
  supportsOrdering?: boolean;
  supportsBookings?: boolean;
  supportsWholesale?: boolean;
  supportsDelivery?: boolean;
  gstNumber?: string;
  fssaiNumber?: string;
  cuisineTypes?: string[];
  priceBand?: number;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  phone?: string;
  email?: string;
  website?: string;
  latitude?: number;
  longitude?: number;
};

export async function createBusiness(
  input: CreateBusinessPayload,
  token: string
): Promise<Business> {
  const response = await safeFetch(`${API_URL}/api/businesses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create business listing (${response.status})`);
  }

  return (await response.json()) as Business;
}

export async function updateBusiness(
  businessId: string,
  input: Partial<CreateBusinessPayload>,
  token: string
): Promise<Business> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update business listing (${response.status})`);
  }

  return (await response.json()) as Business;
}

export async function deactivateBusiness(businessId: string, token: string): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to deactivate business (${response.status})`);
  }
}

export async function getAdminBusinesses(
  status?: import("@/types/business").VerificationStatus,
  token?: string
): Promise<Business[]> {
  const params = new URLSearchParams();
  if (status) params.set("status", status);

  const response = await safeFetch(`${API_URL}/api/businesses/admin/verifications?${params.toString()}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load admin verifications (${response.status})`);
  }

  return (await response.json()) as Business[];
}

export async function verifyBusiness(
  businessId: string,
  status: "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED",
  token: string,
  reason?: string
): Promise<Business> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/verify`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update verification status (${response.status})`);
  }

  return (await response.json()) as Business;
}

export async function submitBusinessForReview(businessId: string, token: string): Promise<Business> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/submit-review`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit business for review (${response.status})`);
  }

  return (await response.json()) as Business;
}

export async function uploadBusinessPhotos(
  businessId: string,
  files: File[],
  token: string,
  caption?: string
): Promise<BusinessPhoto[]> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("photos", file);
  }
  if (caption) {
    formData.append("caption", caption);
  }

  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/photos`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to upload photos (${response.status})`);
  }

  return (await response.json()) as BusinessPhoto[];
}

export async function deleteBusinessPhoto(
  businessId: string,
  photoId: string,
  token: string
): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/photos/${photoId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to delete photo (${response.status})`);
  }
}

export async function setPrimaryBusinessPhoto(
  businessId: string,
  photoId: string,
  token: string
): Promise<BusinessPhoto> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/photos/${photoId}/primary`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to set primary photo (${response.status})`);
  }

  return (await response.json()) as BusinessPhoto;
}

export async function listBusinessPhotos(businessId: string, token?: string): Promise<BusinessPhoto[]> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/photos`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load business photos (${response.status})`);
  }

  return (await response.json()) as BusinessPhoto[];
}

// ── STAGE B: BRANCHES, MEMBERS, VERIFICATION DOCUMENTS, ADMIN AUDIT & CATEGORIES ──

export type CreateBranchPayload = {
  name: string;
  isPrimary?: boolean;
  address: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
};

export async function createBusinessBranch(
  businessId: string,
  input: CreateBranchPayload,
  token: string
): Promise<BusinessBranch> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/branches`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create branch (${response.status})`);
  }
  return (await response.json()) as BusinessBranch;
}

export async function updateBusinessBranch(
  businessId: string,
  branchId: string,
  input: Partial<CreateBranchPayload> & { isActive?: boolean },
  token: string
): Promise<BusinessBranch> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/branches/${branchId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update branch (${response.status})`);
  }
  return (await response.json()) as BusinessBranch;
}

export async function deleteBusinessBranch(
  businessId: string,
  branchId: string,
  token: string
): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/branches/${branchId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to delete branch (${response.status})`);
  }
}

export type AddMemberPayload = {
  email: string;
  memberRole: "MANAGER" | "STAFF" | "CHEF" | "ACCOUNTANT";
  canManageCatalogue?: boolean;
  canManageOrders?: boolean;
  canManagePromotions?: boolean;
};

export async function addBusinessMember(
  businessId: string,
  input: AddMemberPayload,
  token: string
): Promise<BusinessMember> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/members`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to add team member (${response.status})`);
  }
  return (await response.json()) as BusinessMember;
}

export async function removeBusinessMember(
  businessId: string,
  memberId: string,
  token: string
): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/members/${memberId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to remove team member (${response.status})`);
  }
}

export async function uploadVerificationDocument(
  businessId: string,
  file: File,
  metadata: { documentType: DocumentType; title: string; documentNumber?: string },
  token: string
): Promise<VerificationDocument> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("documentType", metadata.documentType);
  formData.append("title", metadata.title);
  if (metadata.documentNumber) {
    formData.append("documentNumber", metadata.documentNumber);
  }

  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/documents`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to upload document (${response.status})`);
  }
  return (await response.json()) as VerificationDocument;
}

export async function deleteVerificationDocument(
  businessId: string,
  docId: string,
  token: string
): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/documents/${docId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to delete document (${response.status})`);
  }
}

export async function getAdminDocuments(
  token: string,
  status?: "PENDING" | "VERIFIED" | "REJECTED"
): Promise<VerificationDocument[]> {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  const response = await safeFetch(`${API_URL}/api/businesses/admin/documents?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load documents queue (${response.status})`);
  }
  return (await response.json()) as VerificationDocument[];
}

export async function reviewVerificationDocument(
  businessId: string,
  docId: string,
  input: { status: "VERIFIED" | "REJECTED"; reviewerNotes?: string },
  token: string
): Promise<VerificationDocument> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/documents/${docId}/review`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to review document (${response.status})`);
  }
  return (await response.json()) as VerificationDocument;
}

export async function getAdminAuditLogs(token: string, limit = 60): Promise<AuditLogEntry[]> {
  const response = await safeFetch(`${API_URL}/api/businesses/admin/audit-logs?limit=${limit}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load audit logs (${response.status})`);
  }
  return (await response.json()) as AuditLogEntry[];
}

export async function createCategory(
  input: { name: string; description?: string; icon?: string },
  token: string
): Promise<Category> {
  const response = await safeFetch(`${API_URL}/api/categories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create category (${response.status})`);
  }
  return (await response.json()) as Category;
}

export async function createSubcategory(
  categoryId: string,
  input: { name: string; description?: string },
  token: string
): Promise<Subcategory> {
  const response = await safeFetch(`${API_URL}/api/categories/${categoryId}/subcategories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create subcategory (${response.status})`);
  }
  return (await response.json()) as Subcategory;
}

// ── STAGE C: SUGGESTIONS, SAVED BOOKMARKS, ENQUIRIES, CLAIMS & REPORTS ──

export async function getSearchSuggestions(
  q: string,
  city?: string
): Promise<SearchSuggestionsResponse> {
  const clean = q.trim();
  if (!clean) return { businesses: [], categories: [], services: [] };

  const params = new URLSearchParams({ q: clean });
  if (city?.trim()) params.set("city", city.trim());

  const response = await safeFetch(`${API_URL}/api/businesses/suggestions?${params.toString()}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load search suggestions (${response.status})`);
  }
  return (await response.json()) as SearchSuggestionsResponse;
}

export async function replyToReview(
  businessId: string,
  reviewId: string,
  reply: string,
  token: string
): Promise<Review> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/reviews/${reviewId}/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reply }),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to reply to review (${response.status})`);
  }
  return (await response.json()) as Review;
}

export async function getSavedBusinesses(token: string): Promise<Business[]> {
  const response = await safeFetch(`${API_URL}/api/saved`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load saved businesses (${response.status})`);
  }
  return (await response.json()) as Business[];
}

export async function saveBusinessBookmark(businessId: string, token: string): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/saved/${businessId}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to save business (${response.status})`);
  }
}

export async function unsaveBusinessBookmark(businessId: string, token: string): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/saved/${businessId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to remove saved business (${response.status})`);
  }
}

export async function submitBusinessEnquiry(
  businessId: string,
  input: { customerName: string; customerPhone: string; customerEmail?: string; message: string },
  token?: string
): Promise<BusinessEnquiry> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/enquiries`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to send enquiry (${response.status})`);
  }
  return (await response.json()) as BusinessEnquiry;
}

export async function getMyEnquiries(token: string): Promise<BusinessEnquiry[]> {
  const response = await safeFetch(`${API_URL}/api/enquiries/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load enquiries (${response.status})`);
  }
  return (await response.json()) as BusinessEnquiry[];
}

export async function getBusinessEnquiries(
  businessId: string,
  token: string
): Promise<BusinessEnquiry[]> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/enquiries`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load business enquiries (${response.status})`);
  }
  return (await response.json()) as BusinessEnquiry[];
}

export async function replyBusinessEnquiry(
  businessId: string,
  enquiryId: string,
  input: { reply: string; status?: "IN_PROGRESS" | "RESPONDED" | "CLOSED" },
  token: string
): Promise<BusinessEnquiry> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/enquiries/${enquiryId}/reply`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to reply to enquiry (${response.status})`);
  }
  return (await response.json()) as BusinessEnquiry;
}

export async function claimBusiness(
  businessId: string,
  input: { businessEmail?: string; businessPhone?: string; evidenceNote: string },
  token: string
): Promise<unknown> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/claim`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit business claim (${response.status})`);
  }
  return response.json();
}

export async function submitReport(
  input: {
    targetType: "BUSINESS" | "REVIEW";
    businessId?: string;
    reviewId?: string;
    reason: string;
    details?: string;
  },
  token?: string
): Promise<unknown> {
  const response = await safeFetch(`${API_URL}/api/reports`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit report (${response.status})`);
  }
  return response.json();
}

export async function getAdminReports(token: string): Promise<Array<{
  id: string;
  targetType: string;
  reason: string;
  details?: string | null;
  status: string;
  adminNotes?: string | null;
  createdAt: string;
  business?: { id: string; name: string; city: string } | null;
  review?: { id: string; rating: number; comment?: string | null; isHidden: boolean; user?: { fullName: string } } | null;
  reporter?: { fullName: string; email: string } | null;
}>> {
  const response = await safeFetch(`${API_URL}/api/reports/admin`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load reports (${response.status})`);
  }
  return response.json();
}

export async function resolveAdminReport(
  reportId: string,
  input: { status: "REVIEWED" | "RESOLVED" | "DISMISSED"; adminNotes?: string; hideReview?: boolean },
  token: string
): Promise<unknown> {
  const response = await safeFetch(`${API_URL}/api/reports/admin/${reportId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to resolve report (${response.status})`);
  }
  return response.json();
}

// ── STAGE D: CATALOGUE / MENU, OPERATING HOURS, CONSUMER ORDERS & BOOKINGS ──

export type CatalogueVariant = { name: string; priceDelta: number };
export type CatalogueAddon = { name: string; price: number };

export async function createBusinessServiceItem(
  businessId: string,
  input: {
    name: string;
    description?: string;
    price?: number | null;
    itemType?: "DISH" | "PRODUCT" | "SERVICE";
    categoryName?: string;
    dietaryType?: "VEG" | "NON_VEG" | "EGGETARIAN" | "VEGAN" | null;
    variants?: CatalogueVariant[];
    addons?: CatalogueAddon[];
    stockQty?: number | null;
    isAvailable?: boolean;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/services`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to add catalogue item (${response.status})`);
  }
  return response.json();
}

export async function updateBusinessServiceItem(
  businessId: string,
  serviceId: string,
  input: Partial<{
    name: string;
    description: string;
    price: number | null;
    itemType: "DISH" | "PRODUCT" | "SERVICE";
    categoryName: string;
    dietaryType: "VEG" | "NON_VEG" | "EGGETARIAN" | "VEGAN" | null;
    stockQty: number | null;
    isAvailable: boolean;
  }>,
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/services/${serviceId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update catalogue item (${response.status})`);
  }
  return response.json();
}

export async function deleteBusinessServiceItem(
  businessId: string,
  serviceId: string,
  token: string
): Promise<void> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/services/${serviceId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to delete catalogue item (${response.status})`);
  }
}

export async function upsertBusinessHours(
  businessId: string,
  hours: Array<{
    dayOfWeek: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
    openTime: string;
    closeTime: string;
    isClosed: boolean;
  }>,
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/hours`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ hours }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update operating hours (${response.status})`);
  }
  return response.json();
}

export async function createConsumerOrder(
  input: {
    businessId: string;
    fulfilmentType: "DELIVERY" | "PICKUP" | "DINE_IN";
    paymentMethod?: "CASH_ON_DELIVERY" | "PAY_AT_STORE";
    deliveryAddress?: string;
    customerPhone?: string;
    notes?: string;
    promoCode?: string;
    items: Array<{
      serviceId: string;
      quantity: number;
      variantName?: string;
      addonNames?: string[];
    }>;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to place order (${response.status})`);
  }
  return response.json();
}

export async function getMyConsumerOrders(token: string) {
  const response = await safeFetch(`${API_URL}/api/orders/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load orders (${response.status})`);
  }
  return response.json();
}

export async function getBusinessOrders(businessId: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/orders`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load merchant orders (${response.status})`);
  }
  return response.json();
}

export async function updateOrderStatus(
  orderId: string,
  input: {
    status: "ACCEPTED" | "PROCESSING" | "READY" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
    cancellationReason?: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/orders/${orderId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update order status (${response.status})`);
  }
  return response.json();
}

export async function createBookingRequest(
  businessId: string,
  input: {
    bookingType: "TABLE" | "APPOINTMENT";
    bookingDate: string;
    partySize: number;
    customerPhone: string;
    notes?: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to request booking (${response.status})`);
  }
  return response.json();
}

export async function getMyBookings(token: string) {
  const response = await safeFetch(`${API_URL}/api/bookings/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load bookings (${response.status})`);
  }
  return response.json();
}

export async function getBusinessBookings(businessId: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/bookings`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load business bookings (${response.status})`);
  }
  return response.json();
}

export async function updateBookingStatus(
  bookingId: string,
  input: { status: "CONFIRMED" | "CANCELLED" | "COMPLETED"; merchantNote?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/bookings/${bookingId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update booking (${response.status})`);
  }
  return response.json();
}

// ── STAGE E: MERCHANT ANALYTICS & TELEMETRY ──

export async function trackBusinessEvent(
  input: {
    businessId: string;
    eventType:
      | "IMPRESSION"
      | "PROFILE_VIEW"
      | "SEARCH_APPEARANCE"
      | "CALL_CLICK"
      | "DIRECTIONS_CLICK"
      | "ENQUIRY"
      | "OFFER_CLAIM";
    source?: string;
  },
  token?: string
): Promise<void> {
  try {
    await safeFetch(`${API_URL}/api/analytics/track`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(input),
    });
  } catch {
    // Non-blocking telemetry
  }
}

export async function getBusinessAnalytics(
  businessId: string,
  token: string,
  days = 30
): Promise<import("@/types/business").MerchantAnalyticsSummary> {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/analytics?days=${days}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load analytics (${response.status})`);
  }
  return response.json();
}

// ── STAGE F: LOCAL MARKETING, PROMOTIONS & COUPON REDEMPTION ──

export async function getPublicOffers(filters?: { locality?: string; search?: string }) {
  const params = new URLSearchParams();
  if (filters?.locality?.trim()) params.set("locality", filters.locality.trim());
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();
  const response = await safeFetch(`${API_URL}/api/offers${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load offers (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").PromotionCampaign[]>;
}

export async function getMyOfferClaims(token: string) {
  const response = await safeFetch(`${API_URL}/api/offers/my-claims`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load claimed coupons (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").CouponClaim[]>;
}

export async function claimOffer(campaignId: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/offers/${campaignId}/claim`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to claim offer (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").CouponClaim>;
}

export async function redeemOfferClaim(
  input: { claimCode: string; orderAmount?: number },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/offers/redeem`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to redeem voucher (${response.status})`);
  }
  return response.json();
}

export async function getBusinessCampaigns(businessId: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/campaigns`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load business campaigns (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").PromotionCampaign[]>;
}

export async function createBusinessCampaign(
  businessId: string,
  input: {
    title: string;
    description: string;
    offerType: "PERCENTAGE" | "FLAT_DISCOUNT" | "COUPON_CODE" | "COMBO_DEAL" | "SPONSORED_PROMO";
    discountPercent?: number;
    discountFlat?: number;
    minOrderAmount?: number;
    couponCode?: string;
    terms?: string;
    targetLocality: string;
    audience: string;
    budgetAmount?: number;
    dailyLimit?: number;
    totalRedemptionLimit?: number;
    isSponsored?: boolean;
    startDate: string;
    endDate: string;
    submitForApproval?: boolean;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/campaigns`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create campaign (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").PromotionCampaign>;
}

export async function updateCampaignStatus(
  campaignId: string,
  input: { status: import("@/types/business").CampaignStatus; reviewerNotes?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/offers/${campaignId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update campaign status (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").PromotionCampaign>;
}

export async function getAdminCampaigns(token: string, status?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  const qs = params.toString();
  const response = await safeFetch(`${API_URL}/api/admin/campaigns${qs ? `?${qs}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load admin campaigns (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").PromotionCampaign[]>;
}

// ── STAGE G: WHOLESALE B2B, SUPPLIERS, RFQS, PURCHASE ORDERS & DISPUTES ──

export async function getVerifiedSuppliers(filters?: { city?: string; search?: string }) {
  const params = new URLSearchParams();
  if (filters?.city?.trim()) params.set("city", filters.city.trim());
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();
  const response = await safeFetch(`${API_URL}/api/wholesale/suppliers${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load suppliers (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupplierProfile[]>;
}

export async function onboardSupplier(
  input: {
    businessId: string;
    gstNumber?: string;
    deliveryCoverage: string;
    tradeTerms: string;
    minOrderValue?: number;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/suppliers/onboard`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to onboard supplier (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupplierProfile>;
}

export async function getWholesaleProducts(filters?: { search?: string; businessId?: string; categoryName?: string }) {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.businessId) params.set("businessId", filters.businessId);
  if (filters?.categoryName) params.set("categoryName", filters.categoryName);
  const qs = params.toString();
  const response = await safeFetch(`${API_URL}/api/wholesale/products${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load wholesale products (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").WholesaleProduct[]>;
}

export async function createWholesaleProduct(
  input: {
    businessId: string;
    name: string;
    sku: string;
    brand?: string;
    categoryName: string;
    unit: string;
    packSize: string;
    wholesalePrice: number;
    moq: number;
    gstRatePercent?: number;
    stockStatus?: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/products`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to create wholesale SKU (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").WholesaleProduct>;
}

export async function createWholesaleRfq(
  input: {
    productId: string;
    requestedQty: number;
    targetUnitPrice?: number;
    deliveryAddress?: string;
    message: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/rfqs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit quotation request (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").QuotationRequest>;
}

export async function getMyWholesaleRfqs(token: string) {
  const response = await safeFetch(`${API_URL}/api/wholesale/rfqs/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load RFQs (${response.status})`);
  }
  return response.json() as Promise<{
    asBuyer: import("@/types/business").QuotationRequest[];
    asSupplier: import("@/types/business").QuotationRequest[];
  }>;
}

export async function negotiateWholesaleRfq(
  rfqId: string,
  input: { message: string; proposedUnitPrice?: number },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/rfqs/${rfqId}/negotiate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to send counteroffer (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").QuotationRequest>;
}

export async function decideWholesaleRfq(
  rfqId: string,
  input: { decision: "ACCEPT" | "DECLINE"; deliveryAddress?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/rfqs/${rfqId}/decision`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to finalize RFQ (${response.status})`);
  }
  return response.json() as Promise<{
    quotation: import("@/types/business").QuotationRequest;
    order: import("@/types/business").WholesaleOrder | null;
  }>;
}

export async function getMyWholesaleOrders(token: string) {
  const response = await safeFetch(`${API_URL}/api/wholesale/orders/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load wholesale orders (${response.status})`);
  }
  return response.json() as Promise<{
    asBuyer: import("@/types/business").WholesaleOrder[];
    asSupplier: import("@/types/business").WholesaleOrder[];
  }>;
}

export async function updateWholesaleOrderStatus(
  orderId: string,
  input: { status?: "CONFIRMED" | "PROCESSING" | "DISPATCHED" | "DELIVERED" | "CANCELLED"; paymentReconciled?: boolean },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/orders/${orderId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update wholesale order (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").WholesaleOrder>;
}

export async function raiseTradeDispute(
  input: {
    targetType: "WHOLESALE_ORDER" | "CONSUMER_ORDER";
    wholesaleOrderId?: string;
    consumerOrderId?: string;
    reason: string;
    details: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/disputes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit dispute (${response.status})`);
  }
  return response.json();
}

export async function getAdminSuppliers(token: string) {
  const response = await safeFetch(`${API_URL}/api/wholesale/admin/suppliers`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load supplier queue (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupplierProfile[]>;
}

export async function verifyAdminSupplier(
  businessId: string,
  status: "VERIFIED" | "REJECTED",
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/suppliers/${businessId}/verify`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to verify supplier (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupplierProfile>;
}

export async function getAdminDisputes(token: string) {
  const response = await safeFetch(`${API_URL}/api/wholesale/admin/disputes`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load disputes (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").TradeDispute[]>;
}

export async function resolveAdminDispute(
  disputeId: string,
  input: { status: "UNDER_REVIEW" | "RESOLVED" | "CLOSED"; resolutionNote: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/wholesale/admin/disputes/${disputeId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to resolve dispute (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").TradeDispute>;
}

// ── STAGE H: DELIVERY PARTNER, DISPATCH POOL & FLEET OVERSIGHT ──

export async function dispatchOrderToDeliveryPool(
  businessId: string,
  orderId: string,
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/orders/${orderId}/dispatch`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to dispatch order (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryAssignment>;
}

export async function getDeliveryProfile(token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/profile`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load delivery profile (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryPartnerProfile | null>;
}

export async function registerDeliveryPartner(
  input: {
    vehicleType: string;
    vehicleNumber?: string;
    licenseNumber?: string;
    operatingCity: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/delivery/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to register delivery partner (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryPartnerProfile>;
}

export async function setDeliveryAvailability(isAvailable: boolean, token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/availability`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ isAvailable }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update availability (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryPartnerProfile>;
}

export async function getAvailableDeliveries(token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/available`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load delivery pool (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryAssignment[]>;
}

export async function getMyDeliveries(token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/assignments/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load assigned deliveries (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryAssignment[]>;
}

export async function acceptDeliveryAssignment(assignmentId: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/assignments/${assignmentId}/accept`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to accept assignment (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryAssignment>;
}

export async function updateDeliveryProgress(
  assignmentId: string,
  input: { status: "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | "ISSUE_REPORTED"; proofOfDeliveryNote?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/delivery/assignments/${assignmentId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update delivery status (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryAssignment>;
}

export async function reportDeliveryIssue(
  input: { assignmentId?: string; summary: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/delivery/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to report issue (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryIssue>;
}

export async function getMyDeliveryIssues(token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/issues/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load issues (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryIssue[]>;
}

export async function getAdminDeliveryOverview(token: string) {
  const response = await safeFetch(`${API_URL}/api/delivery/admin/overview`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load fleet overview (${response.status})`);
  }
  return response.json() as Promise<{
    partners: import("@/types/business").DeliveryPartnerProfile[];
    assignments: import("@/types/business").DeliveryAssignment[];
    issues: import("@/types/business").DeliveryIssue[];
  }>;
}

export async function verifyAdminDeliveryPartner(
  partnerId: string,
  status: "VERIFIED" | "REJECTED",
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/delivery/admin/partners/${partnerId}/verify`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to verify delivery partner (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").DeliveryPartnerProfile>;
}

// ── STAGE I: IN-APP NOTIFICATIONS & ADMIN USER GOVERNANCE ──

export async function getMyNotifications(token: string) {
  const response = await safeFetch(`${API_URL}/api/notifications/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load notifications (${response.status})`);
  }
  return response.json() as Promise<{
    items: import("@/types/business").AppNotification[];
    unreadCount: number;
  }>;
}

export async function markNotificationRead(id: string, token: string) {
  const response = await safeFetch(`${API_URL}/api/notifications/${id}/read`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to mark notification read (${response.status})`);
  }
  return response.json();
}

export async function markAllNotificationsRead(token: string) {
  const response = await safeFetch(`${API_URL}/api/notifications/read-all`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to mark notifications read (${response.status})`);
  }
  return response.json();
}

export async function getAdminUsers(token: string, search?: string) {
  const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
  const response = await safeFetch(`${API_URL}/api/admin/users${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load platform users (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").AdminUserSummary[]>;
}

export async function governAdminUser(
  userId: string,
  input: {
    roles?: Array<"USER" | "OWNER" | "ADMIN" | "SUPPLIER" | "DELIVERY_PARTNER">;
    isActive?: boolean;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/admin/users/${userId}/governance`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update user governance (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").AdminUserSummary>;
}

// ── STAGE J: BOOKING AVAILABILITY, AUTH CAPABILITIES, SUPPORT TICKETS & MONETIZATION LEDGER ──

export async function getBookingAvailability(businessId: string, date?: string) {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  const response = await safeFetch(`${API_URL}/api/businesses/${businessId}/booking-availability${qs}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load booking availability (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").BookingAvailability>;
}

export async function getAuthCapabilities() {
  const response = await safeFetch(`${API_URL}/api/auth/capabilities`, { cache: "no-store" });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load auth capabilities (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").AuthCapabilities>;
}

export async function requestPasswordReset(email: string) {
  const response = await safeFetch(`${API_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Password reset request failed (${response.status})`);
  }
  return response.json() as Promise<{ message: string }>;
}

export async function resetPasswordWithToken(input: { token: string; newPassword: string }) {
  const response = await safeFetch(`${API_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Password reset failed (${response.status})`);
  }
  return response.json() as Promise<{ message: string }>;
}

export async function requestPhoneOtp(phone: string, purpose: "LOGIN" | "VERIFY_PHONE" = "LOGIN", token?: string | null) {
  const response = await safeFetch(`${API_URL}/api/auth/otp/request`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ phone, purpose }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `OTP request failed (${response.status})`);
  }
  return response.json() as Promise<{ message: string }>;
}

export async function createSupportTicket(
  input: {
    category: "GENERAL" | "LISTING_CORRECTION" | "ORDER_ISSUE" | "PARTNER_ONBOARDING" | "GRIEVANCE" | "PRIVACY_LEGAL";
    subject: string;
    message: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    businessId?: string;
  },
  token?: string | null
) {
  const response = await safeFetch(`${API_URL}/api/support/tickets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to submit support ticket (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupportTicket>;
}

export async function getMySupportTickets(token: string) {
  const response = await safeFetch(`${API_URL}/api/support/tickets/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load support tickets (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupportTicket[]>;
}

export async function getAdminSupportTickets(token: string, status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const response = await safeFetch(`${API_URL}/api/support/admin/tickets${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load admin support tickets (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupportTicket[]>;
}

export async function updateAdminSupportTicket(
  ticketId: string,
  input: { status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED"; adminNotes?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/support/admin/tickets/${ticketId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update support ticket (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").SupportTicket>;
}

export async function getMonetizationPlans() {
  const response = await safeFetch(`${API_URL}/api/monetization/plans`, { cache: "no-store" });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load plans (${response.status})`);
  }
  return response.json() as Promise<{
    onlinePaymentConfigured: boolean;
    paymentProvider: string | null;
    plans: import("@/types/business").MonetizationPlan[];
  }>;
}

export async function requestMerchantSubscription(
  input: {
    businessId: string;
    planCode: "FREE_PHASE1" | "VERIFIED_GROWTH" | "SPONSORED_SLOT" | "LEAD_PACKAGE";
    notes?: string;
  },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/monetization/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to request plan (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").MerchantSubscription>;
}

export async function getMySubscriptions(token: string) {
  const response = await safeFetch(`${API_URL}/api/monetization/mine`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load subscriptions (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").MerchantSubscription[]>;
}

export async function getAdminSubscriptions(token: string, status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const response = await safeFetch(`${API_URL}/api/monetization/admin/subscriptions${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to load billing records (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").MerchantSubscription[]>;
}

export async function updateAdminSubscription(
  subId: string,
  input: { status: "PENDING_PAYMENT" | "ACTIVE" | "CANCELLED" | "EXPIRED"; notes?: string },
  token: string
) {
  const response = await safeFetch(`${API_URL}/api/monetization/admin/subscriptions/${subId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response, `Failed to update subscription (${response.status})`);
  }
  return response.json() as Promise<import("@/types/business").MerchantSubscription>;
}

