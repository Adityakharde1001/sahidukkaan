import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { Prisma } from "@sahidukkaan/database";
import { AppError } from "../utils/AppError";

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) console.error(err);
    return res.status(err.statusCode).json({ error: { message: err.message, code: err.code } });
  }

  if (err instanceof ZodError) {
    const details = err.flatten().fieldErrors;
    return res.status(400).json({
      error: {
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        details,
      },
    });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: {
        message: err.code === "LIMIT_FILE_SIZE" ? "Uploaded file exceeds maximum allowed size" : err.message,
        code: err.code,
      },
    });
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error("Database initialization/connection error:", err.message);
    return res.status(503).json({
      error: {
        message: "Database service unavailable. Ensure PostgreSQL is running.",
        code: "DATABASE_UNAVAILABLE",
      },
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P1001" || err.code === "P1002") {
      return res.status(503).json({
        error: {
          message: "Database service unavailable. Ensure PostgreSQL is running.",
          code: "DATABASE_UNAVAILABLE",
        },
      });
    }
    if (err.code === "P2002") {
      return res.status(409).json({
        error: { message: `Duplicate value for: ${(err.meta?.target as string[])?.join(", ")}`, code: "DUPLICATE" },
      });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ error: { message: "Record not found", code: "NOT_FOUND" } });
    }
  }

  console.error(err);
  return res.status(500).json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } });
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.path}`, code: "ROUTE_NOT_FOUND" } });
}
