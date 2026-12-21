import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagee-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const STRANGER_EMAIL = `${RUN_TAG}-stranger@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let strangerToken = "";
let adminToken = "";
let subcategoryId = "";
let verifiedBizId = "";
let pendingBizId = "";

describe("Stage E — Merchant Analytics Telemetry, Completeness & Inventory Alerts", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-e-analytics" },
      update: {},
      create: { name: "Stage E Analytics", slug: "stage-e-analytics" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-e-grocery" } },
      update: {},
      create: { name: "Grocery Stage E", slug: "stage-e-grocery", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage E Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage E Owner",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    strangerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage E Visitor",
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

    const b1 = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shrirampur Fresh Kirana",
        description: "Authentic neighbourhood grocery & staples delivery store in Shrirampur.",
        subcategoryId,
        businessType: "RETAIL",
        phone: "9822088112",
        address: "Main Road, Ward 1",
        area: "Main Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        latitude: 19.621,
        longitude: 74.658,
        supportsOrdering: true,
      });
    verifiedBizId = b1.body.id;

    await request(app)
      .patch(`/api/businesses/${verifiedBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    const b2 = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Pending Unlisted Shop",
        subcategoryId,
        address: "Subhash Road",
        area: "Subhash Chowk",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    pendingBizId = b2.body.id;
  });

  it("tracks real engagement events, separates visits from sales, and flags low stock", async () => {
    // Track views & clicks strictly for verified listing
    await request(app)
      .post("/api/analytics/track")
      .set("Authorization", `Bearer ${strangerToken}`)
      .send({ businessId: verifiedBizId, eventType: "PROFILE_VIEW", source: "business_detail" })
      .expect(201);

    await request(app)
      .post("/api/analytics/track")
      .send({ businessId: verifiedBizId, eventType: "CALL_CLICK", source: "actions_bar" })
      .expect(201);

    await request(app)
      .post("/api/analytics/track")
      .send({ businessId: verifiedBizId, eventType: "DIRECTIONS_CLICK", source: "actions_bar" })
      .expect(201);

    // Unverified listing events must not be tracked
    const pendingTrack = await request(app)
      .post("/api/analytics/track")
      .send({ businessId: pendingBizId, eventType: "PROFILE_VIEW" })
      .expect(201);
    expect(pendingTrack.body.tracked).toBe(false);

    // Low-stock product item
    const svc = await request(app)
      .post(`/api/businesses/${verifiedBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Indrayani Rice 5kg",
        price: 380,
        itemType: "PRODUCT",
        categoryName: "Grains",
        stockQty: 3,
      })
      .expect(201);

    // Place 1 real consumer order (qty: 2 => ₹760, remaining stock = 1)
    await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${strangerToken}`)
      .send({
        businessId: verifiedBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: svc.body.id, quantity: 2 }],
      })
      .expect(201);

    // Stranger cannot view merchant private analytics
    await request(app)
      .get(`/api/businesses/${verifiedBizId}/analytics`)
      .set("Authorization", `Bearer ${strangerToken}`)
      .expect(403);

    // Owner fetches real aggregated metrics
    const statsRes = await request(app)
      .get(`/api/businesses/${verifiedBizId}/analytics?days=30`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.engagement.profileViews).toBe(1);
    expect(statsRes.body.engagement.uniqueLoggedInVisitors).toBe(1);
    expect(statsRes.body.engagement.callClicks).toBe(1);
    expect(statsRes.body.engagement.directionsClicks).toBe(1);
    expect(statsRes.body.commerce.ordersCount).toBe(1);
    expect(statsRes.body.commerce.grossOrderValue).toBe(760);
    expect(statsRes.body.inventoryAlerts.length).toBe(1);
    expect(statsRes.body.inventoryAlerts[0].stockQty).toBe(1);
    expect(statsRes.body.profileCompleteness.score).toBeGreaterThanOrEqual(70);
  });
});

