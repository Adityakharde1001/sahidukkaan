# SahiDukkaan — System Architecture

## 1. Repository & Runtime Topology

SahiDukkaan is structured as an npm workspaces monorepo inside `c:\Users\ADITYA\Downloads\sahidukkaan-frontend-api-search-v0.2-fresh`:

- **`packages/database`** (`@sahidukkaan/database`)
  - PostgreSQL + Prisma 5.20 schema (`prisma/schema.prisma`), generated client (`generated/client`), idempotent category/subcategory seed (`prisma/seed-categories.ts`), and compiled singleton client (`dist/index.js`, built from `src/index.ts` for Node v24 CommonJS/ESM compatibility).
- **`apps/api`** (`@sahidukkaan/api`)
  - Express + TypeScript HTTP API compiled to `apps/api/dist/` (`port 4000`).
  - Modular domain architecture under `apps/api/src/modules/`:
    - `auth` (`auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.schema.ts`, `adminUsers.routes.ts`)
    - `categories` (`categories.routes.ts`, `categories.controller.ts`, `categories.service.ts`, `categories.schema.ts`)
    - `businesses` (`businesses.routes.ts`, `businesses.controller.ts`, `businesses.service.ts`, `branches.service.ts`, `members.service.ts`, `documents.service.ts`, `photos.controller.ts`, `photos.service.ts`, `workspace.controller.ts`, `businesses.schema.ts`)
    - `commerce` (`commerce.routes.ts`, `catalogue.service.ts`, `orders.service.ts`)
    - `reviews` (`reviews.routes.ts`, `reviews.controller.ts`, `reviews.service.ts`)
    - `saved` (`saved.routes.ts`)
    - `engagement` (`engagement.routes.ts`, `engagement.service.ts`)
    - `analytics` (`analytics.routes.ts`, `analytics.service.ts`)
    - `promotions` (`promotions.routes.ts`, `promotions.service.ts`)
    - `wholesale` (`wholesale.routes.ts`, `wholesale.service.ts`)
    - `delivery` (`delivery.routes.ts`, `delivery.service.ts`)
    - `notifications` (`notifications.routes.ts`, `notifications.service.ts`)
    - `storage` (`storage.service.ts`)
- **`apps/web`** (`@sahidukkaan/web`)
  - Next.js 15.5 (`App Router`, React 19, `port 3000`).
  - Shared `AppShell` navigation wrapper (`components/AppShell.tsx`), official raster brand suite (`components/ui/BrandLogo.tsx`, `public/brand/`), crisp monochrome category icon set (`components/ui/CategoryIcon.tsx`), universal search (`components/SearchExperience.tsx`), shared location context (`lib/location.ts` with `localStorage` + custom event sync), and i18n dictionary (`lib/i18n.ts`, `en` / `hi` / `mr`).

## 2. Canonical Business Identity Architecture

Every merchant entity maintains a single canonical `Business` primary ID (`Business.id`) connected across all five workspaces without duplicate shop creation:

1. **Discovery & Identity**: `Business`, `Category`, `Subcategory`, `BusinessBranch`, `OperatingHours`, `BusinessPhoto`, `VerificationDocument`, `ClaimRequest`, `BusinessReport`.
2. **Access Control**: `User` holds a primary `role` and a multi-role PostgreSQL array (`roles: Role[]` covering `USER`, `OWNER`, `ADMIN`, `SUPPLIER`, `DELIVERY_PARTNER`), plus per-shop team delegation via `BusinessMember` (`MANAGER`, `STAFF`, `CHEF`, `ACCOUNTANT` with granular `canManageCatalogue`, `canManageOrders`, `canManagePromotions` permissions).
3. **Consumer Commerce & Food**: `BusinessService` (dish/product/service catalogue, veg/non-veg indicators, availability, stock alerts), `ConsumerOrder`, `ConsumerOrderItem`, `BookingRequest`. Strictly separated from wholesale B2B.
4. **Local Marketing**: `PromotionCampaign` (`DRAFT` -> `SUBMITTED` -> `PENDING_APPROVAL` -> `APPROVED` -> `ACTIVE` -> `COMPLETED`), `CouponClaim`, `CouponRedemption`.
5. **Wholesale B2B**: `SupplierProfile` (`VERIFIED` gate), `WholesaleProduct` (SKU, pack size, MOQ, bulk tiers), `QuotationRequest`, `QuotationMessage` (negotiation loop), `WholesaleOrder` (`poNumber`), `WholesaleInvoice`, `TradeDispute`.
6. **Delivery & Fulfilment**: `DeliveryPartnerProfile` (`VERIFIED` gate, vehicle & availability), `DeliveryAssignment` (exclusive pool acceptance + pickup/transit/POD completion), `DeliveryIssue`.
7. **Observability, Governance & Engagement**: `AnalyticsEvent`, `Notification`, `AuditLog`, `SavedBusiness`, `BusinessEnquiry`, `Review`.

## 3. Location & Search Consistency Model

- Global selected browsing location lives in `lib/location.ts` (`sahidukkaan_location` + `sahidukkaan:location-change` event).
- Unset location never silently impersonates a hardcoded city (`formatHeroHeadlineCity` returns `null`, displaying `"Right around you."` and a prompt button).
- Selecting a town/city (`Shrirampur`, `Shirdi`, `Rahuri`, `Ahmednagar`, `Nashik`, `Pune`, `Mumbai`, etc.) synchronizes header, hero headline (`"All in [City]."`), hero search bar selector, homepage discovery feeds, `/categories/[slug]`, and `/food`.
- Backend discovery (`businesses.service.ts`) matches `city` across both `Business.city` and active `BusinessBranch.city` records (`branches: { some: { isActive: true, city: ... } }`) and never silently falls back to outside towns when the selected city has zero listings.
- Explicit location queries such as `"hospitals in Pune"` (`parseSearchLocationIntent`) pass `?q=hospitals&city=Pune&explicitCity=1` without altering the user's persisted browsing location.
