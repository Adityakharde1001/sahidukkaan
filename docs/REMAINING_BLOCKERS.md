# SahiDukkaan — Remaining Blockers & Production Considerations

## 1. Current Local Environment Status
No blocking defects remain for local full-stack execution across PostgreSQL 17, compiled Express API (`port 4000`), and production-built Next.js 15 frontend (`port 3000`). All 9 Vitest suites (`32/32` tests), frontend TypeScript checks, Next.js `24/24` route production build, and live API checks pass.

## 2. Items Scoped to Production Infrastructure / External Providers
These items are not bugs inside the workspace codebase, but external infrastructure steps needed before public internet launch:

1. **Managed Cloud Object Storage Credentials (`S3_*`)**: Local filesystem upload persistence (`apps/api/uploads/`) works locally; multi-instance cloud hosting requires configuring `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_BASE_URL` in production `.env`.
2. **Online Payment Gateway Onboarding**: Consumer ordering and B2B wholesale POs operate with explicit offline/trade payment methods (`CASH_ON_DELIVERY`, `PAY_AT_STORE`, `TRADE_TERMS`) rather than faked online checkouts. Integrating UPI / card online capture requires merchant KYC with Razorpay / Cashfree and signed webhook verification.
3. **Out-of-Band OTP / SMS & Web Push Keys**: In-app notifications are fully persistent in PostgreSQL (`Notification` table + header bell); adding SMS OTP verification or mobile push alerts requires MSG91/Twilio and VAPID credentials.
4. **HTTPS Termination, Domain & CORS Origins**: Update `CORS_ORIGIN` (`apps/api`) and `NEXT_PUBLIC_API_URL` (`apps/web`) from `localhost` to production HTTPS domains with TLS termination at reverse proxy / CDN.
5. **Legacy Dev Seed External Photo URL**: One existing record in the local `sahidukkaan` dev database (`Green Leaf Restaurant`) references `https://picsum.photos/seed/greenleaf1/600/400`; `BusinessCard.tsx` now handles external image failures gracefully via `onError` fallback to the clean storefront placeholder card (`sd-business-placeholder`), and owners can upload real local/S3 replacement photos inside Merchant Hub.
