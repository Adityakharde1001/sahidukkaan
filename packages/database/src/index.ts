import { PrismaClient } from "../generated/client/index.js";

// Singleton pattern: in dev, ts-node-dev / nodemon hot-reloads can create
// multiple PrismaClient instances and exhaust Postgres connections.
// Stashing the instance on globalThis avoids that.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export * from "../generated/client/index.js";
