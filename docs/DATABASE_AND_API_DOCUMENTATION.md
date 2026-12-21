# SahiDukkaan — Database & API Documentation

## 1. Authoritative Prisma Schema (34 PostgreSQL Models)
Defined in `packages/database/prisma/schema.prisma` (`PostgreSQL 17`, `sahidukkaan` & `sahidukkaan_test`):

- **Identity & Governance (2)**: `User`, `AuditLog`
- **Taxonomy & Discovery Core (4)**: `Category`, `Subcategory`, `Business`, `BusinessBranch`
- **Merchant Workspace & Trust (7)**: `BusinessMember`, `VerificationDocument`, `BusinessPhoto`, `OperatingHours`, `BusinessService`, `ClaimRequest`, `BusinessReport`
- **Customer Engagement (3)**: `Review`, `SavedBusiness`, `BusinessEnquiry`
- **Consumer Commerce & Food (3)**: `ConsumerOrder`, `ConsumerOrderItem`, `BookingRequest`
- **Analytics & Local Promotions (4)**: `AnalyticsEvent`, `PromotionCampaign`, `CouponClaim`, `CouponRedemption`
- **Wholesale B2B (7)**: `SupplierProfile`, `WholesaleProduct`, `QuotationRequest`, `QuotationMessage`, `WholesaleOrder`, `WholesaleInvoice`, `TradeDispute`
- **Delivery & Notifications (4)**: `DeliveryPartnerProfile`, `DeliveryAssignment`, `DeliveryIssue`, `Notification`

## 2. Seed Data
- `packages/database/prisma/seed-categories.ts`: Idempotently seeds priority categories and subcategories (`food-dining`, `grocery-kirana`, `health-wellness`, `petrol-auto`, `public-services`, `transport-logistics`, `shopping-retail`, `home-services`, `wholesale-b2b` plus sub-verticals `clothing-apparel`, `footwear-shoes`, `salons-spas`, `electronics-mobile`, `petrol-pumps`, `auto-repair`, `home-living`, `jewellery-accessories`, `pharmacies`, `opticals-eye-care`, `appliances-electronics`, `bakeries`, `hardware-electricals`, `gyms`, `events-services`).

## 3. Express REST API Modules (`http://localhost:4000`)

- **Health**: `GET /health`
- **Auth & Admin Governance**:
  - `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/me`, `POST /api/auth/change-password`
  - `GET /api/admin/users`, `PATCH /api/admin/users/:userId/governance`
- **Categories & Discovery**:
  - `GET /api/categories`, Admin `POST/PATCH/DELETE /api/categories/*`
  - `GET /api/businesses` (`search`, `categorySlug`, `subcategorySlug`, `subcategoryId`, `city`, `businessType`, `minRating`, `lat`, `lng`, `radiusKm`, `sort`, `page`, `pageSize`) — matches `Business.city` AND active `BusinessBranch.city`
  - `GET /api/businesses/suggestions` (`q`, `city`) — grouped Businesses, Categories, Services
  - `GET /api/businesses/mine`, `GET /api/businesses/:id`, `POST /api/businesses`, `PATCH /api/businesses/:id`, `PATCH /api/businesses/:id/verify`, `DELETE /api/businesses/:id`
- **Branches, Members, Docs, Photos & Operating Hours**:
  - `GET/POST/PATCH /api/businesses/:id/branches*`, `GET/POST/PATCH /api/businesses/:id/members*`
  - `POST /api/businesses/:id/documents`, `GET /api/admin/documents`, `PATCH /api/businesses/:id/documents/:docId/review`
  - `POST /api/businesses/:id/photos` (`multipart/form-data`), `PATCH /api/businesses/:id/photos/:photoId/primary`, `DELETE /api/businesses/:id/photos/:photoId`
  - `PUT /api/businesses/:id/hours`
- **Reviews, Bookmarks, Enquiries & Claims**:
  - `GET/POST /api/businesses/:id/reviews`, `POST /api/businesses/:id/reviews/:reviewId/reply`, `POST /api/businesses/:id/reports`, `GET /api/admin/reports`, `PATCH /api/admin/reports/:reportId`
  - `GET /api/saved`, `POST/DELETE /api/businesses/:id/save`
  - `POST /api/businesses/:id/enquiries`, `GET /api/enquiries/mine`, `GET/PATCH /api/businesses/:id/enquiries*`
  - `POST /api/businesses/:id/claim`, `GET /api/admin/claims`, `PATCH /api/admin/claims/:claimId`
- **Consumer Commerce (`commerce.routes.ts`)**:
  - `POST/PATCH/DELETE /api/businesses/:id/services*`
  - `POST /api/businesses/:id/orders`, `GET /api/orders/mine`, `GET/PATCH /api/businesses/:id/orders*`
  - `POST /api/businesses/:id/bookings`, `GET /api/bookings/mine`, `GET/PATCH /api/businesses/:id/bookings*`
- **Analytics & Promotions**:
  - `POST /api/analytics/track`, `GET /api/businesses/:id/analytics`
  - `GET /api/offers`, `POST /api/offers/:campaignId/claim`, `GET /api/offers/my-claims`, `POST /api/businesses/:id/campaigns*`, `GET /api/admin/campaigns`, `PATCH /api/admin/campaigns/:campaignId/status`, `POST /api/businesses/:id/campaigns/redeem`
- **Wholesale B2B (`/api/wholesale/*`) & Delivery (`/api/delivery/*`) & Notifications (`/api/notifications/*`)**:
  - Suppliers onboarding/verification, wholesale SKUs, quotations & negotiation messages, B2B POs & invoices, trade disputes (`POST/GET /api/wholesale/disputes`, `PATCH /api/wholesale/admin/disputes/:id`)
  - Delivery partner onboarding/verification, pool offers & acceptances, pickup/transit/POD updates, issues, order dispatch (`POST /api/businesses/:id/orders/:orderId/dispatch`)
  - Notifications (`GET /api/notifications/mine`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`)
