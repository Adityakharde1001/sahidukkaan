# SahiDukkaan — Automated Test Report

All reported tests executed directly against compiled builds and running services after final edits, with zero skipped tests or relaxed assertions.

## 1. Backend Integration Suite (`vitest run` on `sahidukkaan_test`)
- **Command**: `npm run build -w @sahidukkaan/database; npm run build -w @sahidukkaan/api; npm test -w @sahidukkaan/api`
- **Result**: **9 test files passed (9), 32 tests passed (32), 0 failed** (`Duration: 4.84s`):
  1. `src/__tests__/stage-a-auth.test.ts` — 10 tests passed (signup/login, mixed-case email normalization, JWT revocation after password change, server-side logout, multi-role `ADMIN` guard, `429 RATE_LIMITED`)
  2. `src/__tests__/stage-b-business.test.ts` — 7 tests passed (canonical business creation, ownership checks, staff permissions, branch CRUD, verification documents, photo primary/deletion)
  3. `src/__tests__/stage-c-discovery.test.ts` — 5 tests passed (geo `radiusKm=5` + `nearest` sort, service/dish search, grouped suggestions, self-review `403`, report moderation, enquiries, claim ownership transfer `409`, `subcategorySlug` filter, active `Shirdi` branch discovery, `Nashik` strict empty isolation)
  4. `src/__tests__/stage-d-commerce.test.ts` — 4 tests passed (rich catalogue items/variants/veg flags, consumer orders subtotal/status workflow, booking request approval)
  5. `src/__tests__/stage-e-analytics.test.ts` — 1 test passed (analytics event ingestion, merchant metrics aggregation, profile completeness score)
  6. `src/__tests__/stage-f-promotions.test.ts` — 1 test passed (campaign lifecycle, admin approval, claim + checkout discount redemption)
  7. `src/__tests__/stage-g-wholesale.test.ts` — 1 test passed (supplier verification gate, B2B product SKU, quote negotiation, PO invoice, dispute flow)
  8. `src/__tests__/stage-h-delivery.test.ts` — 1 test passed (delivery onboarding/verification, merchant dispatch, pool accept, POD delivery completion)
  9. `src/__tests__/stage-i-notifications-governance.test.ts` — 2 tests passed (lifecycle notifications read/read-all, Admin multi-role grant & suspend/reinstate governance)

## 2. Frontend Typecheck & Production Build
- **TypeScript (`npx --workspace=@sahidukkaan/web tsc --noEmit`)**: Passed (`exit 0`, 0 errors).
- **Production Next.js 15.5.23 Build (`npm run build -w @sahidukkaan/web`)**: Passed (`exit 0`), compiled cleanly in `1997ms`, static + dynamic routes built **`24/24`**.

## 3. Location Intent & Category Catalog Unit Assertions
- **Verified (`node --input-type=module`)**: 8 strict assertions passed covering `parseSearchLocationIntent("hospitals in Pune")`, `"best biryani in shirdi"`, `"hospital near me"`, `formatHeroHeadlineCity` (`null` when unset, `"Shirdi"` when selected), `PRIMARY_MARKETPLACE_CATEGORIES` (`11`), `SECONDARY_MARKETPLACE_SHORTCUTS` (`8`), and `findCategoryBySlug("footwear-shoes")`.

## 4. Headless Chromium End-to-End & Multi-Viewport QA (`browser-e2e.mjs`)
- **Target**: Production Web (`http://localhost:3000`) connected to Production Express API (`http://localhost:4000`) & PostgreSQL 17.
- **Verified assertions (`0` failures, `consoleErrors: []`, `pageExceptions: []`)**:
  - Initial unset location renders honest `"Right around you."` hero state (no hardcoded city).
  - All local homepage photographic collage & category images loaded (`brokenImagesCount: 0`); `11` primary category cards, `8` secondary pills, `6` trust strip items present.
  - Inline town switching (`Shrirampur` -> `Shirdi` -> `Rahuri` -> `Nashik`) dynamically updates `"All in [City]."` headline and header pill without full page reload.
  - Refreshing browser preserves `"All in Shirdi."` via persisted storage.
  - All 19 primary + secondary category links preserve `?city=Shirdi`; clicking `"Footwear & Shoes"` navigates cleanly to `/categories/footwear-shoes?city=Shirdi` (`Footwear & Shoes in Shirdi`).
  - Navigating back and submitting `"hospitals in Pune"` via Enter key opens `/search?q=hospitals&city=Pune&explicitCity=1` while leaving saved browsing city `"Shirdi"` untouched; submitting `"Biryani"` via Search CTA button routes to `/search?q=Biryani&city=Shirdi`.
  - Keyboard `Tab` focus movement and mobile hamburger drawer open state verified.
  - Responsive zero-horizontal-overflow verified across all 7 viewports: `360px`, `390px`, `430px`, `768px`, `1024px`, `1366px`, `1440px`.
