import type { BusinessSearchResponse, Business } from "@/types/business";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  role: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type SignupInput = LoginInput & {
  fullName: string;
  phone?: string;
};

async function requestAuth<TInput>(path: string, input: TInput): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: unknown };
    } | null;
    const message = body?.error?.message;

    throw new Error(
      typeof message === "string" && message.trim()
        ? message
        : `SahiDukkaan API returned ${response.status}`
    );
  }

  return (await response.json()) as AuthResponse;
}

export function login(input: LoginInput) {
  return requestAuth("login", input);
}

export function signup(input: SignupInput) {
  return requestAuth("signup", input);
}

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
