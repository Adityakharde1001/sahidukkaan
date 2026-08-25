# Sahi Dukkaan

Local business directory — full backend API + shared database package,
built as a proper npm-workspaces monorepo (matches your existing
`apps/` + `packages/` structure).

**Read `docs/PROJECT_KUNDLI.md` first** — it's the full spec, schema
rationale, API map, and the running "current state" log. Paste it into
any future chat session so you never have to re-explain context.

## Prerequisites

- Node.js 18+
- A running PostgreSQL instance (local or hosted) with a database
  created, e.g. `createdb sahidukkaan`

## Setup (exact commands, in order)

```bash
# 1. from the monorepo root
npm install

# 2. configure the API's environment
cp apps/api/.env.example apps/api/.env
# then edit apps/api/.env — set DATABASE_URL to your real Postgres
# connection string, and set JWT_SECRET to a real random value:
#   openssl rand -base64 48

# 3. generate the Prisma client
npm run db:generate

# 4. create and apply the initial migration (this creates every table)
npm run db:migrate
# when prompted for a migration name, use: init

# 5. seed sample data (3 categories, 9 subcategories, 1 full business
#    with photos/hours/services, 1 review, 3 users)
npm run db:seed

# 6. start the API
npm run dev:api
```

The API runs at **http://localhost:4000**. Check `GET /health` first
to confirm it's up, then hit `GET /api/categories` and
`GET /api/businesses`.

## Seeded logins

| Role | Email | Password |
|---|---|---|
| Admin | admin@sahidukkaan.in | Password@123 |
| Owner | owner@sahidukkaan.in | Password@123 |
| Customer | customer@sahidukkaan.in | Password@123 |

`POST /api/auth/login` with either to get a JWT, then send it as
`Authorization: Bearer <token>` on any protected route.

## Verifying it's actually working

```bash
# health check
curl http://localhost:4000/health

# categories (public)
curl http://localhost:4000/api/categories

# login as owner
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@sahidukkaan.in","password":"Password@123"}'

# use the returned token to create a business
curl -X POST http://localhost:4000/api/businesses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer PASTE_TOKEN_HERE" \
  -d '{
    "name": "Test Cafe",
    "subcategoryId": "PASTE_A_SUBCATEGORY_ID_FROM_/api/categories",
    "address": "1 Main St", "area": "Baner", "city": "Pune",
    "state": "Maharashtra", "pincode": "411045"
  }'
```

## Why things are structured this way

- **`packages/database`** is the *only* place Prisma lives. Both
  `apps/api` and any future `apps/web` import the same generated
  client from `@sahidukkaan/database` — one schema, one source of
  truth, no drift.
- **Each domain (`auth`, `categories`, `businesses`, `reviews`)** gets
  its own `routes / controller / service / schema` files instead of
  one giant `routes.js` — this is what lets the project grow without
  turning into spaghetti.
- **Validation happens at the edge** (zod, in `validateBody`), so
  services can trust their input and stay focused on business logic.
- **Ownership and role checks live in the service layer**, not just
  route middleware — so "can this user edit this business" is checked
  against the actual row, not just their role.

## What I'd build next (see `docs/PROJECT_KUNDLI.md` §31–33 for full roadmap)

1. **Tests** — nothing here has automated tests yet. Start with
   `supertest` integration tests per route, using a separate test
   database.
2. **`apps/web`** — no frontend exists yet in this pass. Next.js is a
   sensible pick since it can read `packages/database` directly for
   server-rendered pages.
3. **Photo upload** — `BusinessPhoto.url` currently expects you to
   already have a URL (seed data uses placeholder images). Add an
   upload endpoint (S3-compatible storage + signed URLs).
4. **Pagination is stubbed but not exercised** — `businessQuerySchema`
   already supports `page`/`pageSize`; wire pagination controls into
   whatever frontend you build.
5. **Rate limiting** on `/api/auth/login` before this goes anywhere
   near production.
