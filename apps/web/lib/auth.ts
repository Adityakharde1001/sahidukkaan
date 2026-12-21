export type UserRole =
  | "USER"
  | "OWNER"
  | "ADMIN"
  | "SUPPLIER"
  | "DELIVERY_PARTNER"
  | string;

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  preferredLanguage?: "en" | "hi" | "mr" | string;
  isVerified?: boolean;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export const AUTH_TOKEN_KEY = "sahidukkaan_token";
export const AUTH_USER_KEY = "sahidukkaan_user";
export const AUTH_CHANGE_EVENT = "sahidukkaan:auth-change";

export function getUserRoles(user: AuthUser | null | undefined): UserRole[] {
  if (!user) return [];
  const set = new Set<UserRole>();
  if (Array.isArray(user.roles)) {
    for (const r of user.roles) {
      if (r) set.add(r);
    }
  }
  if (user.role) {
    set.add(user.role);
  }
  return Array.from(set);
}

export function hasRole(user: AuthUser | null | undefined, ...allowed: UserRole[]): boolean {
  if (!user) return false;
  const userRoles = getUserRoles(user);
  return allowed.some((role) => userRoles.includes(role));
}

export function getStoredAuth(): { token: string | null; user: AuthUser | null } {
  if (typeof window === "undefined") {
    return { token: null, user: null };
  }

  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY)?.trim() || null;
    const rawUser = localStorage.getItem(AUTH_USER_KEY);
    if (!token || !rawUser) {
      return { token: null, user: null };
    }
    const parsed = JSON.parse(rawUser) as AuthUser;
    if (!parsed || typeof parsed !== "object" || !parsed.id) {
      return { token: null, user: null };
    }
    return { token, user: parsed };
  } catch {
    return { token: null, user: null };
  }
}

export function setStoredAuth(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateStoredUser(partial: Partial<AuthUser>): void {
  if (typeof window === "undefined") return;
  const { token, user } = getStoredAuth();
  if (!token || !user) return;
  try {
    const next = { ...user, ...partial };
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
  } catch {
    // Ignore
  }
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
  } catch {
    // Ignore
  }
}

export function subscribeAuthChange(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handler = () => callback();
  window.addEventListener(AUTH_CHANGE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
