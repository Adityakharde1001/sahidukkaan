import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role, prisma } from "@sahidukkaan/database";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

export interface AuthPayload {
  userId: string;
  role: Role;
  roles: Role[];
  tokenVersion: number;
}

interface JwtAuthClaims {
  userId?: string;
  role?: Role;
  roles?: Role[];
  tokenVersion?: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function normalizeUserRoles(primaryRole: Role, roles?: Role[] | null): Role[] {
  const set = new Set<Role>();
  if (Array.isArray(roles)) {
    for (const r of roles) {
      if (r) set.add(r);
    }
  }
  if (primaryRole) {
    set.add(primaryRole);
  }
  if (set.size === 0) {
    set.add(Role.USER);
  }
  return Array.from(set);
}

export function hasAnyRole(
  user: Pick<AuthPayload, "role" | "roles"> | undefined,
  ...allowed: Role[]
): boolean {
  if (!user) return false;
  if (allowed.includes(user.role)) return true;
  return Array.isArray(user.roles) && user.roles.some((r) => allowed.includes(r));
}

async function resolveBearerUser(header?: string): Promise<AuthPayload | null> {
  if (!header?.startsWith("Bearer ")) {
    throw AppError.unauthorized("Missing or malformed Authorization header");
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw AppError.unauthorized("Missing or malformed Authorization header");
  }

  let claims: JwtAuthClaims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET) as JwtAuthClaims;
  } catch {
    throw AppError.unauthorized("Invalid or expired token");
  }

  if (!claims?.userId) {
    throw AppError.unauthorized("Invalid or expired token");
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: {
      id: true,
      role: true,
      roles: true,
      isActive: true,
      tokenVersion: true,
    },
  });

  if (!user || !user.isActive) {
    throw AppError.unauthorized("Account is inactive or no longer exists");
  }

  if (claims.tokenVersion !== user.tokenVersion) {
    throw AppError.unauthorized("Session has expired or was logged out");
  }

  return {
    userId: user.id,
    role: user.role,
    roles: normalizeUserRoles(user.role, user.roles),
    tokenVersion: user.tokenVersion,
  };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authUser = await resolveBearerUser(req.headers.authorization);
    if (!authUser) {
      return next(AppError.unauthorized());
    }
    req.user = authUser;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next();
  }
  try {
    const authUser = await resolveBearerUser(header);
    if (authUser) {
      req.user = authUser;
    }
    return next();
  } catch {
    // Public routes remain accessible even if browser holds a stale token
    return next();
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!hasAnyRole(req.user, ...roles)) {
      return next(AppError.forbidden(`Requires one of: ${roles.join(", ")}`));
    }
    return next();
  };
}
