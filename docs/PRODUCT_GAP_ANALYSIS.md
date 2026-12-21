# SahiDukkaan — Product Gap Analysis & Resolution Summary

## 1. Initial Audit Gaps Resolved Across Stages A–J
Early project audits identified the following structural blockers and product gaps, all of which have been resolved in the codebase:

| Historical Gap | Root Cause Identified | Implemented Resolution |
| --- | --- | --- |
| Homepage showed text hero and silent cross-town fallback | Hardcoded/fallback home search & old Food/Search silent fallbacks masked empty towns; hero lacked photographic category showcase | Implemented the approved photographic hero cover (`hero-marketplace-collage.jpg`), dynamic `"All in [City]."` headline with unset fallback (`"Right around you."`), 11 photo categories, 8 shortcut pills, trust strip, `/categories`, and `/categories/[slug]` with strict city isolation. |
| Promotions, Wholesale B2B & Delivery appeared as static stubs | Modules lacked Prisma models, REST APIs, and workspace UIs | Built Stage F (`PromotionCampaign`, `/api/offers`), Stage G (`SupplierProfile`, `WholesaleProduct`, RFQ/PO/Invoices/Disputes, `/api/wholesale/*`), and Stage H (`DeliveryPartnerProfile`, `DeliveryAssignment`, `/api/delivery/*`) with full PostgreSQL persistence and frontend workflows. |
| Single role column & missing Admin user governance | Original schema lacked multi-role array checks and `/api/admin/users` governance UI | Added PostgreSQL `roles: Role[]` array, `adminUsers.routes.ts`, multi-role checkbox & Suspend/Reinstate UI in `/admin`, and case-normalized auth hardening with rate limits & logout session revocation. |
| Compiled API failed under Node 24 (`prisma` undefined) | `@sahidukkaan/database` exposed unbuilt `src/index.ts` combining `export const prisma` + `export * from "../generated/client/index.js"`, losing `prisma` when CJS-imported under Node 24 | Configured `packages/database/tsconfig.json` (`rootDir: "src"`) and `package.json` (`main: "dist/index.js"`, `build: "tsc"`), removed legacy `src/index.js`, and verified `CJS prisma: true` + `npm run start -w @sahidukkaan/api`. |
| Windows Next 15 static generation hit `spawn UNKNOWN` | Default child process worker spawning during `Generating static pages (0/24)` failed on Windows | Configured `experimental: { cpus: 1 }` inside `apps/web/next.config.ts`, achieving reliable `24/24` route production builds. |
| External seed photo (`picsum.photos`) displayed broken img offline | `<BusinessCard />` lacked an `onError` handler on `<img />` | Added graceful `imgFailed` state switching seamlessly to `.sd-business-placeholder` when external media URLs fail to load. |

## 2. Residual Non-Code Operational Gaps
- External payment gateway merchant integration, managed cloud S3 credentials, SMS/OTP gateway keys, and HTTPS production domain configuration are documented cleanly as external operational dependencies in [EXTERNAL_INTEGRATION_DEPENDENCIES.md](./EXTERNAL_INTEGRATION_DEPENDENCIES.md) and [REMAINING_BLOCKERS.md](./REMAINING_BLOCKERS.md).
