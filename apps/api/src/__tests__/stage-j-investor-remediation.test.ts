import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";
import { issuePasswordResetTokenRecord } from "../modules/auth/auth.service";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagej-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUSTOMER_EMAIL = `${RUN_TAG}-customer@example.test`;
const STRANGER_EMAIL = `${RUN_TAG}-stranger@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let customerToken = "";
let strangerToken = "";
let adminToken = "";
let customerId = "";
let subcategoryId = "";
let verifiedBizId = "";
let unverifiedBizId = "";
let freeServiceId = "";
let paidServiceId = "";

function nextIstWeekdayDate(targetDay: number): string {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const candidate = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + 1));
  while (candidate.getUTCDay() !== targetDay) {
    candidate.setTime(candidate.getTime() + 86_400_000);
  }
  return candidate.toISOString().slice(0, 10);
}

describe("Stage J — Investor Feedback Remediation, Security & Operational Controls", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-j-local" },
      update: {},
      create: { name: "Stage J Local", slug: "stage-j-local" },
    });
    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-j-sub" } },
      update: {},
      create: { name: "Stage J Sub", slug: "stage-j-sub", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage J Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage J Owner",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    const custSignup = await request(app).post("/api/auth/signup").send({
      fullName: "Stage J Customer",
      email: CUSTOMER_EMAIL,
      password: "Password@123",
    });
    customerToken = custSignup.body.token;
    customerId = custSignup.body.user.id;

    strangerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage J Stranger",
        email: STRANGER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    adminToken = (
      await request(app).post("/api/auth/login").send({
        email: ADMIN_EMAIL,
        password: "AdminPass@123",
      })
    ).body.token;

    const biz1 = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shrirampur Genuine Opticals",
        subcategoryId,
        businessType: "RETAIL",
        supportsOrdering: true,
        supportsBookings: true,
        address: "Main Road",
        area: "Ward 2",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    verifiedBizId = biz1.body.id;
    expect(biz1.body.verificationStatus).toBe("SUBMITTED");

    const biz2 = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shrirampur Unverified Draft Shop",
        subcategoryId,
        businessType: "RETAIL",
        supportsOrdering: false,
        address: "College Road",
        area: "Ward 5",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    unverifiedBizId = biz2.body.id;

    // Submit review and verify biz1
    await request(app)
      .post(`/api/businesses/${verifiedBizId}/submit-review`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .expect(200);

    await request(app)
      .patch(`/api/businesses/${verifiedBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    // Add 0-price consultation + priced item to verifiedBizId
    const freeSvc = await request(app)
      .post(`/api/businesses/${verifiedBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Free Eye Power Check", price: 0, itemType: "SERVICE", isAvailable: true });
    freeServiceId = freeSvc.body.id;

    const paidSvc = await request(app)
      .post(`/api/businesses/${verifiedBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Blue-Cut Anti-Glare Frames", price: 1200, itemType: "PRODUCT", stockQty: 10, isAvailable: true });
    paidServiceId = paidSvc.body.id;

    // Set operating hours (Mon-Sat 10:00-19:00, Sunday CLOSED)
    await request(app)
      .put(`/api/businesses/${verifiedBizId}/hours`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        hours: [
          { dayOfWeek: "MONDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "TUESDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "WEDNESDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "THURSDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "FRIDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "SATURDAY", openTime: "10:00", closeTime: "19:00", isClosed: false },
          { dayOfWeek: "SUNDAY", openTime: "00:00", closeTime: "00:00", isClosed: true },
        ],
      })
      .expect(200);
  });

  afterAll(async () => {
    await prisma.supportTicket.deleteMany({
      where: { contactEmail: { in: [CUSTOMER_EMAIL, OWNER_EMAIL] } },
    });
    if (verifiedBizId) await prisma.business.deleteMany({ where: { id: verifiedBizId } });
    if (unverifiedBizId) await prisma.business.deleteMany({ where: { id: unverifiedBizId } });
    await prisma.category.deleteMany({ where: { slug: "stage-j-local" } });
    await prisma.user.deleteMany({
      where: { email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL, STRANGER_EMAIL, ADMIN_EMAIL] } },
    });
    await prisma.$disconnect();
  });

  it("rejects spoofed HTML/text payloads masked with image/jpeg MIME header via magic-byte check", async () => {
    const fakePhoto = await request(app)
      .post(`/api/businesses/${verifiedBizId}/photos`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .attach("photos", Buffer.from("<html><script>alert(1)</script></html>"), {
        filename: "exploit.html",
        contentType: "image/jpeg",
      });
    expect(fakePhoto.status).toBe(400);
    expect(fakePhoto.body.error.code).toBe("INVALID_FILE_CONTENT");

    const fakeDoc = await request(app)
      .post(`/api/businesses/${unverifiedBizId}/documents`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .field("documentType", "GST_CERTIFICATE")
      .field("title", "Spoofed Doc")
      .attach("file", Buffer.from("not-a-real-pdf-or-image"), {
        filename: "spoof.pdf",
        contentType: "application/pdf",
      });
    expect(fakeDoc.status).toBe(400);
    expect(fakeDoc.body.error.code).toBe("INVALID_FILE_CONTENT");
  });

  it("enforces 5-state verification visibility: SUSPENDED hides immediately and VERIFIED restores", async () => {
    const susp = await request(app)
      .patch(`/api/businesses/${verifiedBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "SUSPENDED", reason: "Address mismatch reported" });
    expect(susp.status).toBe(200);
    expect(susp.body.verificationStatus).toBe("SUSPENDED");
    expect(susp.body.suspensionReason).toBe("Address mismatch reported");

    const hiddenSearch = await request(app).get("/api/businesses?search=Shrirampur%20Genuine%20Opticals");
    expect(hiddenSearch.status).toBe(200);
    expect(hiddenSearch.body.items.some((b: { id: string }) => b.id === verifiedBizId)).toBe(false);

    const hiddenDetail = await request(app).get(`/api/businesses/${verifiedBizId}`);
    expect(hiddenDetail.status).toBe(404);

    // Reactivate as VERIFIED
    await request(app)
      .patch(`/api/businesses/${verifiedBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    const visibleAgain = await request(app).get(`/api/businesses/${verifiedBizId}`);
    expect(visibleAgain.status).toBe(200);
  });

  it("rejects ₹0 zero-price items from consumer order checkout", async () => {
    const freeOrder = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: verifiedBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: freeServiceId, quantity: 1 }],
      });
    expect(freeOrder.status).toBe(400);
    expect(freeOrder.body.error.code).toBe("ITEM_NOT_PRICEABLE");

    const validOrder = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: verifiedBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: paidServiceId, quantity: 1 }],
      });
    expect(validOrder.status).toBe(201);
  });

  it("enforces real booking availability: rejects past dates, closed Sunday, outside hours, and duplicate overlaps", async () => {
    const sundayYmd = nextIstWeekdayDate(0); // Sunday
    const tuesdayYmd = nextIstWeekdayDate(2); // Tuesday

    // 1. Query availability endpoint
    const availSun = await request(app).get(`/api/businesses/${verifiedBizId}/booking-availability?date=${sundayYmd}`);
    expect(availSun.status).toBe(200);
    expect(availSun.body.isClosed).toBe(true);
    expect(availSun.body.slots).toHaveLength(0);

    const availTue = await request(app).get(`/api/businesses/${verifiedBizId}/booking-availability?date=${tuesdayYmd}`);
    expect(availTue.status).toBe(200);
    expect(availTue.body.isClosed).toBe(false);
    expect(availTue.body.slots.length).toBeGreaterThan(0);

    // 2. Reject past date
    const pastRes = await request(app)
      .post(`/api/businesses/${verifiedBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "APPOINTMENT",
        bookingDate: new Date(Date.now() - 3_600_000).toISOString(),
        partySize: 1,
        customerPhone: "9822001100",
      });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe("BOOKING_IN_PAST");

    // 3. Reject closed Sunday
    const closedRes = await request(app)
      .post(`/api/businesses/${verifiedBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "APPOINTMENT",
        bookingDate: new Date(`${sundayYmd}T12:00:00.000+05:30`).toISOString(),
        partySize: 1,
        customerPhone: "9822001100",
      });
    expect(closedRes.status).toBe(400);
    expect(closedRes.body.error.code).toBe("BUSINESS_CLOSED_DAY");

    // 4. Reject outside hours (06:30 IST)
    const earlyRes = await request(app)
      .post(`/api/businesses/${verifiedBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "APPOINTMENT",
        bookingDate: new Date(`${tuesdayYmd}T06:30:00.000+05:30`).toISOString(),
        partySize: 1,
        customerPhone: "9822001100",
      });
    expect(earlyRes.status).toBe(400);
    expect(earlyRes.body.error.code).toBe("OUTSIDE_OPERATING_HOURS");

    // 5. Accept valid Tuesday 11:00 IST booking & prevent duplicate overlap
    const validSlotIso = new Date(`${tuesdayYmd}T11:00:00.000+05:30`).toISOString();
    const okRes = await request(app)
      .post(`/api/businesses/${verifiedBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "APPOINTMENT",
        bookingDate: validSlotIso,
        partySize: 1,
        customerPhone: "9822001100",
      });
    expect(okRes.status).toBe(201);

    const dupRes = await request(app)
      .post(`/api/businesses/${verifiedBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "APPOINTMENT",
        bookingDate: validSlotIso,
        partySize: 1,
        customerPhone: "9822001100",
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe("DUPLICATE_BOOKING_SLOT");
  });

  it("persists real Support Tickets, notifies Admin, and enforces ownership/role isolation", async () => {
    const createRes = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        category: "LISTING_CORRECTION",
        subject: "Update closing hours for optical store",
        message: "Shop closes at 8 PM on weekdays during winter.",
        contactName: "Stage J Customer",
        contactEmail: CUSTOMER_EMAIL,
        businessId: verifiedBizId,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.ticketNumber).toMatch(/^SD-SUP-/);
    const ticketId = createRes.body.id;

    // Customer sees own ticket; stranger does not
    const myRes = await request(app)
      .get("/api/support/tickets/mine")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.some((t: { id: string }) => t.id === ticketId)).toBe(true);

    const strangerRes = await request(app)
      .get("/api/support/tickets/mine")
      .set("Authorization", `Bearer ${strangerToken}`);
    expect(strangerRes.body.some((t: { id: string }) => t.id === ticketId)).toBe(false);

    // Admin triage
    await request(app)
      .get("/api/support/admin/tickets")
      .set("Authorization", `Bearer ${customerToken}`)
      .expect(403);

    const resolveRes = await request(app)
      .patch(`/api/support/admin/tickets/${ticketId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "RESOLVED", adminNotes: "Verified hours updated with merchant." });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.status).toBe("RESOLVED");
  });

  it("reports honest unconfigured SMTP/OTP boundaries and revokes old JWTs on token reset", async () => {
    const caps = await request(app).get("/api/auth/capabilities");
    expect(caps.status).toBe(200);
    expect(caps.body.emailPassword).toBe(true);
    expect(caps.body.passwordResetConfigured).toBe(false);
    expect(caps.body.phoneOtpConfigured).toBe(false);

    const forgotRes = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: CUSTOMER_EMAIL });
    expect(forgotRes.status).toBe(503);
    expect(forgotRes.body.error.code).toBe("PROVIDER_NOT_CONFIGURED");

    const otpRes = await request(app)
      .post("/api/auth/otp/request")
      .send({ phone: "9822011223", purpose: "LOGIN" });
    expect(otpRes.status).toBe(503);
    expect(otpRes.body.error.code).toBe("OTP_PROVIDER_NOT_CONFIGURED");

    // Token reset verification (unit-issued hashed token -> resets password & revokes old token)
    const { rawToken } = await issuePasswordResetTokenRecord(customerId);
    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: rawToken, newPassword: "NewStrongPassword@99" });
    expect(resetRes.status).toBe(200);

    // Old customer JWT must now be rejected because tokenVersion incremented
    const staleRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(staleRes.status).toBe(401);
  });

  it("governs honest monetization plans: blocks unverified businesses and creates verifiable invoice records", async () => {
    const plansRes = await request(app).get("/api/monetization/plans");
    expect(plansRes.status).toBe(200);
    expect(plansRes.body.onlinePaymentConfigured).toBe(false);
    expect(plansRes.body.plans.length).toBeGreaterThanOrEqual(3);

    // Reject unverified listing
    const unverifiedReq = await request(app)
      .post("/api/monetization/subscribe")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ businessId: unverifiedBizId, planCode: "VERIFIED_GROWTH" });
    expect(unverifiedReq.status).toBe(403);
    expect(unverifiedReq.body.error.code).toBe("VERIFIED_BUSINESS_REQUIRED");

    // Verified listing creates honest PENDING_PAYMENT invoice (no fake card capture)
    const invoiceReq = await request(app)
      .post("/api/monetization/subscribe")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ businessId: verifiedBizId, planCode: "VERIFIED_GROWTH", notes: "Q1 pilot invoice" });
    expect(invoiceReq.status).toBe(201);
    expect(invoiceReq.body.status).toBe("PENDING_PAYMENT");
    expect(invoiceReq.body.invoiceNumber).toMatch(/^SD-INV-/);
    const subId = invoiceReq.body.id;

    // Admin reconciles offline invoice to ACTIVE
    const activateRes = await request(app)
      .patch(`/api/monetization/admin/subscriptions/${subId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "ACTIVE", notes: "NEFT UTR confirmed" });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.status).toBe("ACTIVE");
  });
});
