# SahiDukkaan Web — Frontend Foundation

Customer-facing Next.js application for SahiDukkaan.

## Current slice

- Human-first Home experience
- Responsive layout
- Search interaction
- Real `GET /api/businesses` integration
- Business result cards
- Verification/rating/photo presentation
- Foundation for the future discovery-entity model

## Run

From the repository root:

```bash
npm install
copy .env.example apps\web\.env.local
npm run dev:web
```

Set `NEXT_PUBLIC_API_URL` to the running API, normally:

```text
http://localhost:4000
```

The API already exposes:

```text
GET /api/businesses
GET /api/businesses/:id
```

The current frontend consumes the first endpoint and is intentionally ready for the detail route next.

## Product principle

SahiDukkaan is not being designed as a clone of another marketplace. The interaction model is:

casual conversation → understand intent → quality + near discovery → trusted result → confident action.

Future discovery entity types can include businesses, public facilities, government services, transport, landmarks, events and campaigns.
