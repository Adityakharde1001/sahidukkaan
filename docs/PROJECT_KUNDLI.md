# SAHI DUKKAAN — PROJECT KUNDLI
### Single Source of Truth for the entire product
*Last updated: 22 August 2026*

> **How to use this file:** paste this whole document at the top of any new
> chat (with any AI) before asking for help. It replaces re-explaining
> context every time. Update the **CURRENT STATE** section at the end of
> every work session — that's the part that actually saves you.

---

## 1. Vision & Business Model

Sahi Dukkaan is a **local business directory** — think JustDial/Yelp for
Indian neighborhoods. Users discover verified local businesses by
category, subcategory, and location. Business owners create and manage
their own listings. Revenue model (future): featured listings,
verification badges, lead generation for businesses.

## 2. Product Requirements (MVP)

- User signup/login (customers + business owners)
- Business owners create/manage listings
- Public search & browse by category → subcategory → city/area
- Business detail page: contact info, address, hours, photos, reviews
- Customers leave one review + rating per business
- Admin can verify/reject business listings

## 3. User Roles & Permissions

| Role | Can do |
|---|---|
| `USER` | browse, search, leave reviews |
| `OWNER` | everything USER can, + create/edit/delete own businesses |
| `ADMIN` | everything, + verify/reject/deactivate any business, manage categories |

Enforced via a `role` enum on `User` + middleware (see §12).

## 4. Feature Map

- Auth (signup, login, JWT refresh)
- Business CRUD (owner-scoped)
- Category/Subcategory management (admin-scoped)
- Search & filter (text, category, city, rating)
- Reviews & ratings (one per user per business, auto-recalculated average)
- Business photos (multiple, one primary)
- Operating hours (per day of week)
- Business services/price list
- Verification workflow (pending → verified/rejected)

## 5. Frontend Architecture (for `apps/web` — not built in this pass)

- **Screens:** Home/Search, Category listing, Business detail, Owner
  dashboard, Add/Edit business, Admin panel, Auth (login/signup)
- **Navigation:** top nav (search + auth state) + role-based routes
- **State:** server state via React Query (or SWR); auth state in a
  small context/store — avoid Redux for this scale
- **API integration:** typed client hitting `apps/api` REST endpoints
  (see §10)
- **UX flow:** guest can browse everything; auth required only to
  post a review or create a business

## 6. Backend Architecture — `apps/api` (built in this pass)

Layered, not fat-controller:

```
route  →  controller  →  service  →  prisma (packages/database)
                ↑
           zod schema (request validation)
```

- **Runtime:** Node.js + Express + TypeScript
- **Validation:** zod, at the controller boundary
- **Auth:** JWT (access token), bcrypt password hashing
- **Errors:** centralized `AppError` class + error-handling middleware
- **Structure:** one folder per domain module (`auth`, `categories`,
  `businesses`, `reviews`), each with `routes / controller / service /
  schema`

## 7. PostgreSQL Database Design

Full schema lives in `packages/database/prisma/schema.prisma`
(§8 below). Summary of tables:

| Table | Purpose | Key relations |
|---|---|---|
| `User` | customers + owners + admins | 1—N `Business` (owner), 1—N `Review` |
| `Category` | top-level (Food, Home Services…) | 1—N `Subcategory` |
| `Subcategory` | e.g. Restaurants, Electricians | N—1 `Category`, 1—N `Business` |
| `Business` | the core listing | N—1 `User` (owner), N—1 `Subcategory`, 1—N `Review`, `BusinessPhoto`, `OperatingHours`, `BusinessService` |
| `BusinessPhoto` | gallery images | N—1 `Business` |
| `OperatingHours` | per weekday open/close | N—1 `Business`, unique per (business, day) |
| `BusinessService` | price list items | N—1 `Business` |
| `Review` | rating + comment | N—1 `Business`, N—1 `User`, unique per (business, user) |

All FKs use `onDelete: Cascade` from the child → parent except
`Business.owner` (`Restrict`, so you can't orphan listings by deleting
a user with active businesses — deactivate instead).

Indexes: `Business(city)`, `Business(subcategoryId)`, `Business(slug)`
unique, `Review(businessId)`.

## 8. Prisma Architecture

- Schema: `packages/database/prisma/schema.prisma`
- Client generated into `packages/database/generated/client` and
  re-exported from `packages/database/src/index.ts` as a singleton —
  so both `apps/api` and (later) `apps/web`'s server code import one
  shared, already-connected client instead of each spinning up their
  own `PrismaClient`.
- Migrations live in `packages/database/prisma/migrations` — **never
  hand-edit these**, always `prisma migrate dev`.

## 9. Business Data Model (detail)

Covered fully by `Business` + `BusinessPhoto` + `OperatingHours` +
`BusinessService` + `Review` + `Business.verificationStatus`. See §7
and the schema file directly for column-level detail — keeping one
copy of truth (the schema) rather than duplicating every column here
so they can't drift out of sync.

## 10. API Master Map

| Method | Route | Auth | Body | Notes |
|---|---|---|---|---|
| POST | `/api/auth/signup` | none | fullName, email, password | returns JWT |
| POST | `/api/auth/login` | none | email, password | returns JWT |
| GET | `/api/categories` | none | — | nested subcategories |
| GET | `/api/businesses` | none | query: search, subcategoryId, city, minRating | list |
| GET | `/api/businesses/:id` | none | — | detail + reviews + photos + hours |
| POST | `/api/businesses` | OWNER/ADMIN | full business payload | creates, `ownerId` from token |
| PATCH | `/api/businesses/:id` | owner or ADMIN | partial payload | 403 if not owner |
| DELETE | `/api/businesses/:id` | owner or ADMIN | — | soft delete (`isActive=false`) |
| POST | `/api/businesses/:id/reviews` | USER+ | rating, comment | 409 if already reviewed |
| PATCH | `/api/businesses/:id/verify` | ADMIN | status | verification workflow |

Every error response: `{ "error": { "message": string, "code": string } }`.

## 11. Frontend ↔ Backend Data Flow

Frontend never talks to Postgres/Prisma directly — always through
`apps/api`. `apps/web` server components (if using Next.js later) may
import `packages/database` directly for read-only server-rendered
pages, but writes always go through the API for validation/auth.

## 12. Authentication System

- Signup hashes password with bcrypt (cost 12), stores `passwordHash`.
- Login verifies, issues a signed JWT (`userId`, `role`, short expiry).
- `middleware/auth.ts` verifies the token, attaches `req.user`.
- `middleware/auth.ts` also exports `requireRole(...roles)` for
  role-gated routes.

## 13–17. Onboarding / Discovery / Search / Review / Admin flows

- **Onboarding:** signup → (optional) become OWNER by creating first
  business → business starts `PENDING` until admin verifies.
- **Discovery:** category → subcategory → filtered list → detail page.
- **Search:** text match on name/description/area + structural filters
  (subcategory, city, min rating) — see `businesses.service.ts`.
- **Review:** one per user per business, business `avgRating`/
  `reviewCount` recalculated on write (see service, uses a transaction).
- **Admin:** verify/reject businesses, manage categories — same API,
  gated by `requireRole('ADMIN')`.

## 18. Security Architecture

- Passwords: bcrypt, never logged, never returned in any response.
- JWT secret from env, never committed.
- `helmet` for HTTP headers, `cors` scoped to known frontend origin.
- All writes validated with zod before touching the DB.
- Ownership checked server-side on every mutating business/review route.

## 19–20. Error Handling & Logging

- `AppError(message, statusCode, code)` thrown anywhere in a service.
- Single Express error-handling middleware formats the response and
  logs server errors (5xx) with stack trace; 4xx logged at info level.
- `morgan` for request logging in dev.

## 21. Testing Strategy (Phase 2)

- Unit tests per service function (business logic) with a test DB.
- Integration tests per route using `supertest`.
- Not included in this pass — flagged as next-priority in §32.

## 22–23. Dev Environment & Git Structure

Matches what you already have: `.github/`, `.vscode/`, `.editorconfig`,
`.env` (local, gitignored) + `.env.example` (committed template).
npm workspaces (root `package.json` → `apps/*`, `packages/*`).

## 24–27. Deployment / Prod DB / Env Vars / Backup

Not built in this pass (no infra access here). Plan: `apps/api` →
Railway/Render, Postgres → managed instance (Neon/Railway), automated
daily backups, `DATABASE_URL` + `JWT_SECRET` as platform env vars,
never in git.

## 28. Performance/Scaling Plan (Phase 3)

Add indexes as query patterns emerge, cache category tree (rarely
changes), paginate `/api/businesses`, consider read replicas only once
real traffic justifies it — not before.

## 29. Future AI/Search/Maps Architecture

Later: PostGIS for real "near me" radius search (lat/lng columns
already exist), full-text search via Postgres `tsvector` or Meilisearch
once catalog grows, AI-assisted business description generation for
owners at listing-creation time.

## 30. Folder Structure (as built this pass)

```
sahidukkaan/
├── apps/
│   └── api/
│       ├── src/
│       │   ├── config/env.ts
│       │   ├── middleware/ (auth, errorHandler, validate)
│       │   ├── utils/ (AppError, asyncHandler)
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   ├── categories/
│       │   │   ├── businesses/
│       │   │   └── reviews/
│       │   ├── app.ts
│       │   └── server.ts
│       ├── .env.example
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   └── database/
│       ├── prisma/schema.prisma
│       ├── src/index.ts
│       └── package.json
├── docs/PROJECT_KUNDLI.md   ← this file
├── package.json               (workspace root)
└── README.md
```

## 31–33. Roadmap / MVP vs Phase 2/3 / Definition of Done

**MVP (this pass):** auth, categories, business CRUD, search, reviews —
API only, fully wired to Postgres via Prisma.
**Phase 2:** `apps/web` frontend, tests, admin verification UI, photo upload.
**Phase 3:** geo search, full-text search, caching, deployment, backups.
**Definition of Done for MVP:** every route in §10 works against a real
Postgres DB with migrations applied, returns correct status codes and
shapes, and ownership/role checks are enforced server-side.

## 34–37. Current State / Known Problems / Completed / Next Task

See **CURRENT STATE** below — keep this block updated every session.

## 38. Rules for Future Chat Sessions

- Paste this whole doc first.
- Never ask the AI to `prisma db pull` after manual schema edits —
  edit `schema.prisma` directly, then `migrate dev`.
- Never reset the database or hand-edit `_prisma_migrations`.
- Update **CURRENT STATE** before ending a session.

## 39. Commands — Do / Don't

**Do:**
```bash
npm install
npm run db:generate     # prisma generate
npm run db:migrate      # prisma migrate dev
npm run db:seed
npm run dev:api
```
**Don't:**
```bash
npx prisma db pull        # overwrites your hand-written schema
npx prisma migrate reset  # wipes the database
```

## 40. Decision Log

- 22 Aug 2026 — Chose npm workspaces (matches existing `package-lock.json`)
  over pnpm/turborepo for this pass — simplest thing that matches what
  you already have on disk.
- 22 Aug 2026 — Prisma client output centralized in
  `packages/database` and re-exported, instead of generating inside
  `apps/api`, so future `apps/web` shares the same client/types.
- 22 Aug 2026 — `uuid()` used for all IDs instead of `uuid(7)` for
  broad Prisma-version compatibility — revisit once your Prisma
  version is pinned and confirmed to support `uuid(7)` client-side.

---

## CURRENT STATE — 22 August 2026

**Project root:** `D:\sahidukkaan` (existing monorepo: `apps/`,
`packages/`, `prisma/`, `database/`, `scripts/`, `tests/`, etc.)

**Database:** PostgreSQL, `localhost:5432`, db `sahidukkaan`, user `postgres`

**Prisma:** using `prisma.config.ts` (Prisma 7-style config)

**Migrations:** 5 applied prior to this pass (per your last session)

**This pass added:** a complete, self-contained reference build of
the API layer (`apps/api`) + shared database package
(`packages/database`) with the full Business/Category/Subcategory/
Review/Photo/OperatingHours schema — written fresh in this sandbox,
**not yet merged into your real `D:\sahidukkaan` project**.

**NEVER:**
- run `db pull` after manually modifying `schema.prisma`
- reset the database
- delete migration history
- manually modify `_prisma_migrations`

**NEXT (to merge this into your real project):**
1. Compare `packages/database/prisma/schema.prisma` from this pass
   against your real `prisma/schema.prisma` — merge column-by-column,
   don't blind-overwrite.
2. Run `npx prisma format` then `npx prisma validate`.
3. `npx prisma migrate dev --name expand_business_domain`.
4. Verify in `psql` or a GUI (TablePlus/DBeaver) that all new tables
   exist.
5. Wire `apps/api` (or your real API location) to the modules built
   in this pass.
6. Update this CURRENT STATE block again before your next session.
