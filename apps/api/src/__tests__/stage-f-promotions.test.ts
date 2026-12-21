import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagef-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUST1_EMAIL = `${RUN_TAG}-cust1@example.test`;
const CUST2_EMAIL = `${RUN_TAG}-cust2@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let cust1Token = "";
let cust2Token = "";
let adminToken = "";
let subcategoryId = "";
let bizId = "";
let serviceId = "";
let campaignId = "";

describe("Stage F — Local Marketing Campaigns, Approval Gates & Coupon Redemption", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-f-promos" },
      update: {},
      create: { name: "Stage F Promos", slug: "stage-f-promos" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-f-cafe" } },
      update: {},
      create: { name: "Cafes Stage F", slug: "stage-f-cafe", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage F Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage F Owner",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    cust1Token = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage F Diner One",
        email: CUST1_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    cust2Token = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage F Diner Two",
        email: CUST2_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    adminToken = (
      await request(app).post("/api/auth/login").send({
        email: ADMIN_EMAIL,
        password: "AdminPass@123",
      })
    ).body.token;

    const bizRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Kala Ghoda Chai House",
        subcategoryId,
        businessType: "FOOD",
        phone: "9822055443",
        address: "MG Road",
        area: "MG Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        supportsOrdering: true,
      });
    bizId = bizRes.body.id;

    await request(app)
      .patch(`/api/businesses/${bizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    const svcRes = await request(app)
      .post(`/api/businesses/${bizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Special Bun Maska Combo",
        price: 200,
        itemType: "DISH",
        categoryName: "Combos",
      });
    serviceId = svcRes.body.id;
  });

  it("enforces admin campaign approval, single claim per user, and server checkout redemption", async () => {
    const start = new Date(Date.now() - 60_000).toISOString();
    const end = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const couponCode = `CHAI${Date.now().toString().slice(-5)}`;

    const cmpRes = await request(app)
      .post(`/api/businesses/${bizId}/campaigns`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Morning Chai Festival 20% Off",
        description: "Save 20% on Bun Maska & Special Chai orders above ₹150.",
        offerType: "PERCENTAGE",
        discountPercent: 20,
        minOrderAmount: 150,
        couponCode,
        targetLocality: "Shrirampur",
        totalRedemptionLimit: 2,
        isSponsored: true,
        startDate: start,
        endDate: end,
        submitForApproval: true,
      });
    expect(cmpRes.status).toBe(201);
    expect(cmpRes.body.status).toBe("PENDING_APPROVAL");
    campaignId = cmpRes.body.id;

    // Public feed hides unapproved campaign
    const feedBefore = await request(app).get("/api/offers");
    expect(feedBefore.body.some((o: { id: string }) => o.id === campaignId)).toBe(false);

    // Merchant cannot self-approve
    const selfApprove = await request(app)
      .patch(`/api/offers/${campaignId}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "ACTIVE" });
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.body.error.code).toBe("ADMIN_APPROVAL_REQUIRED");

    // Admin approves -> active in public feed
    const approveRes = await request(app)
      .patch(`/api/offers/${campaignId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "ACTIVE", reviewerNotes: "Approved local food promo" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe("ACTIVE");

    const feedAfter = await request(app).get("/api/offers");
    expect(feedAfter.body.some((o: { id: string }) => o.id === campaignId)).toBe(true);

    // Customer 1 claims offer
    const claim1 = await request(app)
      .post(`/api/offers/${campaignId}/claim`)
      .set("Authorization", `Bearer ${cust1Token}`);
    expect(claim1.status).toBe(201);
    const claim1Code = claim1.body.claimCode;

    // Duplicate claim rejected
    const dupClaim = await request(app)
      .post(`/api/offers/${campaignId}/claim`)
      .set("Authorization", `Bearer ${cust1Token}`);
    expect(dupClaim.status).toBe(409);
    expect(dupClaim.body.error.code).toBe("ALREADY_CLAIMED");

    // Customer 1 places consumer order using claim1Code -> 20% off ₹200 = ₹40 discount, total = ₹160
    const ordRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${cust1Token}`)
      .send({
        businessId: bizId,
        fulfilmentType: "PICKUP",
        promoCode: claim1Code,
        items: [{ serviceId, quantity: 1 }],
      });
    expect(ordRes.status).toBe(201);
    expect(Number(ordRes.body.discountAmount)).toBe(40);
    expect(Number(ordRes.body.totalAmount)).toBe(160);

    // Reusing same promo blocked cleanly
    const reuseRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${cust1Token}`)
      .send({
        businessId: bizId,
        fulfilmentType: "PICKUP",
        promoCode: claim1Code,
        items: [{ serviceId, quantity: 1 }],
      });
    expect(reuseRes.status).toBe(409);
    expect(reuseRes.body.error.code).toBe("PROMO_ALREADY_REDEEMED");

    // Customer 2 claims and merchant validates/redeems in-store via /api/offers/redeem
    const claim2 = await request(app)
      .post(`/api/offers/${campaignId}/claim`)
      .set("Authorization", `Bearer ${cust2Token}`)
      .expect(201);

    const redeem2 = await request(app)
      .post("/api/offers/redeem")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ claimCode: claim2.body.claimCode, orderAmount: 500 });
    expect(redeem2.status).toBe(201);
    expect(Number(redeem2.body.discountApplied)).toBe(100);

    // Merchant analytics reflects 2 redemptions + 1 attributed order (₹160)
    const bizCampaigns = await request(app)
      .get(`/api/businesses/${bizId}/campaigns`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(bizCampaigns.status).toBe(200);
    const campRow = bizCampaigns.body.find((c: { id: string }) => c.id === campaignId);
    expect(campRow._count.claims).toBe(2);
    expect(campRow._count.redemptions).toBe(2);
    expect(campRow.attributedOrdersCount).toBe(1);
    expect(campRow.attributedOrdersRevenue).toBe(160);
  });
});

