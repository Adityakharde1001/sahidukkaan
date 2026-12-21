# SahiDukkaan — Security & Privacy Report

## 1. Authentication & Session Controls
- **Passwords**: Hashed with `bcryptjs` (`10` salt rounds); minimum complexity validated via Zod schemas in `apps/api/src/modules/auth/auth.schema.ts`.
- **JWT Sessions**: Signed server-side JWTs checked against `User.isActive`, `User.tokenVersion` (where bumped), and `User.passwordUpdatedAt` on protected requests (`requireAuth`). Changing password revokes prior active tokens immediately. Server-side `POST /api/auth/logout` endpoint supported cleanly.
- **Email Normalization**: Emails normalized to lowercase trimmed strings across signup and login to prevent duplicate case-variant accounts.
- **Rate Limiting**: Express rate limiter applied to authentication endpoints returning HTTP `429 RATE_LIMITED`.

## 2. Role-Based Authorization (RBAC)
- **Multi-Role User Identities**: A single `User` holds `roles: Role[]` (`USER`, `OWNER`, `ADMIN`, `SUPPLIER`, `DELIVERY_PARTNER`), preventing identity fragmentation while checking role authorization across every protected route.
- **Business Ownership & Staff Delegation**: Modifying business details, hours, catalogue items, photos, documents, orders, and promotions enforces either primary owner (`Business.ownerId === req.user.id`), active `BusinessMember` permission flag (`canManageCatalogue`, `canManageOrders`, `canManagePromotions`), or `ADMIN`.
- **Verification Gates**: Unverified businesses (`PENDING` / `REJECTED`) are excluded from public discovery (`GET /api/businesses`), food search, and offers. Suppliers and Delivery Partners require `verificationStatus === "VERIFIED"` before publishing B2B wholesale SKUs or accepting delivery pool assignments.

## 3. Data Integrity, Input Validation & Privacy
- **Zod Request Validation**: Every JSON request body, query string, and route payload validates through strict Zod schemas before database access (`apps/api/src/modules/*/*.schema.ts`).
- **Self-Review & Duplicate Claim Protection**: Owners cannot review their own businesses (`403 SELF_REVIEW_FORBIDDEN`). Already-claimed businesses reject duplicate claims (`409 ALREADY_CLAIMED`).
- **Public Contact & Privacy**: Internal admin notes (`rejectionReason`, `reviewerNotes`), user passwords, tokens, and unpublished supplier/delivery partner license details are never exposed to public endpoints.
- **File Uploads**: Validated MIME types and file size ceilings in upload controllers (`photos.controller.ts` & `businesses.routes.ts`) before persistence in configured S3 or `apps/api/uploads/`.
- **Transactional Integrity**: Multi-table operations (consumer checkout orders, promo redemption counters, business claim approval ownership transfer, B2B quotation acceptance) execute inside `prisma.$transaction`.
- **Audit Logging**: Sensitive admin actions (verifying/rejecting businesses, reviewing verification docs, category governance, user suspension/role updates, campaign approvals, supplier/delivery approvals, dispute resolution) persist immutable rows in `AuditLog` (`action`, `actorId`, `entityType`, `entityId`, `metadata`, `ipAddress`).
