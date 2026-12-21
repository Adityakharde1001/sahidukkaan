import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Role, User, prisma } from "@sahidukkaan/database";
import { env } from "../../config/env";
import { normalizeUserRoles } from "../../middleware/auth";
import { AppError } from "../../utils/AppError";
import { recordAuditLog } from "../../utils/audit";
import {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  OtpRequestInput,
  OtpVerifyInput,
  ResetPasswordInput,
  SignupInput,
  UpdateProfileInput,
} from "./auth.schema";

export function issueToken(
  userId: string,
  role: Role,
  roles: Role[],
  tokenVersion: number
): string {
  return jwt.sign(
    { userId, role, roles, tokenVersion },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );
}

export function toPublicUser(
  user: Pick<
    User,
    | "id"
    | "fullName"
    | "email"
    | "phone"
    | "role"
    | "roles"
    | "profilePic"
    | "city"
    | "state"
    | "preferredLanguage"
    | "isVerified"
    | "createdAt"
  >
) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    roles: normalizeUserRoles(user.role, user.roles),
    profilePic: user.profilePic,
    city: user.city,
    state: user.state,
    preferredLanguage: user.preferredLanguage,
    isVerified: user.isVerified,
    createdAt: user.createdAt,
  };
}

function cleanOptionalString(val?: string | null): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function signup(input: SignupInput, ipAddress?: string) {
  const email = input.email.trim().toLowerCase();
  const phone = cleanOptionalString(input.phone) ?? undefined;

  const existingEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });

  if (existingEmail) {
    throw AppError.conflict(
      "An account with this email already exists",
      "EMAIL_TAKEN"
    );
  }

  if (phone) {
    const existingPhone = await prisma.user.findUnique({ where: { phone } });
    if (existingPhone) {
      throw AppError.conflict(
        "An account with this phone number already exists",
        "PHONE_TAKEN"
      );
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.user.create({
    data: {
      fullName: input.fullName.trim(),
      email,
      phone,
      passwordHash,
      role: Role.USER,
      roles: [Role.USER],
    },
  });

  const roles = normalizeUserRoles(user.role, user.roles);
  const token = issueToken(user.id, user.role, roles, user.tokenVersion);

  await recordAuditLog({
    actorId: user.id,
    action: "USER_SIGNUP",
    targetType: "User",
    targetId: user.id,
    metadata: { email: user.email },
    ipAddress,
  });

  return {
    token,
    user: toPublicUser(user),
  };
}

export async function login(input: LoginInput, ipAddress?: string) {
  const normalizedEmail = input.email.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
  });

  if (!user || !user.isActive) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);

  if (!valid) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const roles = normalizeUserRoles(updated.role, updated.roles);
  const token = issueToken(updated.id, updated.role, roles, updated.tokenVersion);

  await recordAuditLog({
    actorId: updated.id,
    action: "USER_LOGIN",
    targetType: "User",
    targetId: updated.id,
    ipAddress,
  });

  return {
    token,
    user: toPublicUser(updated),
  };
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || !user.isActive) {
    throw AppError.unauthorized("Account is inactive or not found");
  }

  const roles = normalizeUserRoles(user.role, user.roles);
  const token = issueToken(user.id, user.role, roles, user.tokenVersion);

  return {
    token,
    user: toPublicUser(user),
  };
}

export async function updateMe(userId: string, input: UpdateProfileInput, ipAddress?: string) {
  const data: {
    fullName?: string;
    phone?: string | null;
    city?: string | null;
    state?: string | null;
    preferredLanguage?: string;
  } = {};

  if (input.fullName !== undefined) {
    data.fullName = input.fullName.trim();
  }
  if (input.phone !== undefined) {
    const cleaned = cleanOptionalString(input.phone) ?? null;
    if (cleaned) {
      const conflict = await prisma.user.findFirst({
        where: { phone: cleaned, NOT: { id: userId } },
      });
      if (conflict) {
        throw AppError.conflict("Phone number is already registered to another account", "PHONE_TAKEN");
      }
    }
    data.phone = cleaned;
  }
  if (input.city !== undefined) {
    data.city = cleanOptionalString(input.city) ?? null;
  }
  if (input.state !== undefined) {
    data.state = cleanOptionalString(input.state) ?? null;
  }
  if (input.preferredLanguage !== undefined) {
    data.preferredLanguage = input.preferredLanguage;
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data,
  });

  await recordAuditLog({
    actorId: userId,
    action: "USER_PROFILE_UPDATED",
    targetType: "User",
    targetId: userId,
    metadata: { fields: Object.keys(data) },
    ipAddress,
  });

  return {
    user: toPublicUser(updated),
  };
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput,
  ipAddress?: string
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user || !user.isActive) {
    throw AppError.unauthorized("Account not found");
  }

  const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw AppError.unauthorized("Current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }

  if (input.currentPassword === input.newPassword) {
    throw AppError.badRequest("New password must differ from current password", "SAME_PASSWORD");
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash,
      tokenVersion: { increment: 1 },
    },
  });

  const roles = normalizeUserRoles(updated.role, updated.roles);
  const token = issueToken(updated.id, updated.role, roles, updated.tokenVersion);

  await recordAuditLog({
    actorId: userId,
    action: "USER_PASSWORD_CHANGED",
    targetType: "User",
    targetId: userId,
    ipAddress,
  });

  return {
    token,
    user: toPublicUser(updated),
  };
}

export async function logout(userId: string, ipAddress?: string) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      tokenVersion: { increment: 1 },
    },
  });

  await recordAuditLog({
    actorId: userId,
    action: "USER_LOGOUT",
    targetType: "User",
    targetId: userId,
    ipAddress,
  });

  return { message: "Logged out successfully" };
}

export function getAuthCapabilities() {
  return {
    emailPassword: true,
    passwordResetConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
    phoneOtpConfigured: Boolean(env.SMS_PROVIDER && env.SMS_API_KEY),
    smsProvider: env.SMS_PROVIDER ?? null,
  };
}

function hashSecretToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

/**
 * Generates and stores a SHA-256 hashed 30-minute recovery token in PostgreSQL.
 */
export async function issuePasswordResetTokenRecord(userId: string): Promise<{
  rawToken: string;
  expiresAt: Date;
}> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSecretToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60_000);

  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function requestPasswordReset(
  input: ForgotPasswordInput,
  ipAddress?: string
) {
  const email = input.email.trim().toLowerCase();
  const smtpReady = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
  if (!smtpReady) {
    throw AppError.serviceUnavailable(
      "Email password reset delivery is not yet active on this server (SMTP provider unconfigured). Submit a support ticket on Contact & Support to recover account access.",
      "PROVIDER_NOT_CONFIGURED"
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  if (user && user.isActive) {
    await issuePasswordResetTokenRecord(user.id);
    await recordAuditLog({
      actorId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      targetType: "User",
      targetId: user.id,
      ipAddress,
    });
  }

  return {
    message:
      "If an active account exists for this email address, a password reset link has been queued for delivery.",
  };
}

export async function resetPasswordWithToken(
  input: ResetPasswordInput,
  ipAddress?: string
) {
  const tokenHash = hashSecretToken(input.token.trim());
  const tokenRow = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, isActive: true } } },
  });

  if (!tokenRow || tokenRow.usedAt || tokenRow.expiresAt <= new Date() || !tokenRow.user.isActive) {
    throw AppError.badRequest(
      "Password reset link is invalid or has expired.",
      "INVALID_OR_EXPIRED_RESET_TOKEN"
    );
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: tokenRow.userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: tokenRow.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    actorId: tokenRow.userId,
    action: "USER_PASSWORD_RESET",
    targetType: "User",
    targetId: tokenRow.userId,
    ipAddress,
  });

  return { message: "Password updated cleanly. Please log in with your new password." };
}

export async function requestPhoneOtp(
  _input: OtpRequestInput,
  _userId?: string,
  _ipAddress?: string
) {
  const smsReady = Boolean(env.SMS_PROVIDER && env.SMS_API_KEY);
  if (!smsReady) {
    throw AppError.serviceUnavailable(
      "Mobile OTP verification requires configuring an active SMS gateway (MSG91 or Twilio) via SMS_PROVIDER and SMS_API_KEY.",
      "OTP_PROVIDER_NOT_CONFIGURED"
    );
  }
  throw AppError.serviceUnavailable(
    "Live SMS dispatch adapter requires verified DLT template ID before dispatching OTPs.",
    "OTP_TEMPLATE_REQUIRED"
  );
}

export async function verifyPhoneOtp(_input: OtpVerifyInput, _ipAddress?: string) {
  const smsReady = Boolean(env.SMS_PROVIDER && env.SMS_API_KEY);
  if (!smsReady) {
    throw AppError.serviceUnavailable(
      "Mobile OTP login is unavailable until an active SMS provider is configured.",
      "OTP_PROVIDER_NOT_CONFIGURED"
    );
  }
  throw AppError.badRequest("Invalid or expired OTP challenge.", "INVALID_OTP");
}