import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import { prisma } from "@sahidukkaan/database";

import { env } from "../../config/env";

import { AppError } from "../../utils/AppError";

import { LoginInput, SignupInput } from "./auth.schema";

function issueToken(userId: string, role: string): string {
  return jwt.sign(
    { userId, role },
    env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function toPublicUser(user: {
  id: string;
  fullName: string;
  email: string;
  role: string;
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };
}

export async function signup(input: SignupInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    throw AppError.conflict(
      "An account with this email already exists",
      "EMAIL_TAKEN"
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
    },
  });

  const token = issueToken(user.id, user.role);

  return {
    token,
    user: toPublicUser(user),
  };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user || !user.isActive) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const valid = await bcrypt.compare(
    input.password,
    user.passwordHash
  );

  if (!valid) {
    throw AppError.unauthorized("Invalid email or password");
  }

  const token = issueToken(user.id, user.role);

  return {
    token,
    user: toPublicUser(user),
  };
}