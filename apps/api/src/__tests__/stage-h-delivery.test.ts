import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stageh-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUSTOMER_EMAIL = `${RUN_TAG}-customer@example.test`;
const RIDER_EMAIL = `${RUN_TAG}-rider@example.test`;
const OTHER_RIDER_EMAIL = `${RUN_TAG}-rider2@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let customerToken = "";
let riderToken = "";
let otherRiderToken = "";
let adminToken = "";
let subcategoryId = "";
let bizId = "";
let serviceId = "";
let deliveryOrderId = "";

describe("Stage H — Delivery Partner Onboarding, Dispatch Pool, Privacy Scoping & Proof of Delivery", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-h-delivery" },
      update: {},
      create: { name: "Stage H Delivery", slug: "stage-h-delivery" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-h-food" } },
      update: {},
      create: { name: "Stage H Express Food", slug: "stage-h-food", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage H Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage H Merchant",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    customerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage H Customer",
        email: CUSTOMER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    riderToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage H Rider",
        email: RIDER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    otherRiderToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage H Other Rider",
        email: OTHER_RIDER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    adminToken = (
      await request(app).post("/api/auth/login").send({
        email: ADMIN_EMAIL,
        password: "AdminPass@123",
      })
    ).body.token;

    const biz = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Express Thali Kitchen",
        subcategoryId,
        businessType: "FOOD",
        phone: "9822077665",
        address: "Station Chowk",
        area: "Station Chowk",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        supportsOrdering: true,
        supportsDelivery: true,
      });
    bizId = biz.body.id;

    await request(app)
      .patch(`/api/businesses/${bizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    const svc = await request(app)
      .post(`/api/businesses/${bizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Deluxe Veg Thali",
        price: 180,
        itemType: "DISH",
        categoryName: "Thali",
      });
    serviceId = svc.body.id;

    const ord = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: bizId,
        fulfilmentType: "DELIVERY",
        deliveryAddress: "Bungalow 7, Ward 3, Shrirampur",
        customerPhone: "9822033445",
        items: [{ serviceId, quantity: 2 }],
      });
    deliveryOrderId = ord.body.id;
  });

  it("enforces verification gating, drops private customer fields before acceptance, and syncs POD delivery completion", async () => {
    // Merchant dispatches delivery order into delivery pool
    const dispatchRes = await request(app)
      .post(`/api/businesses/${bizId}/orders/${deliveryOrderId}/dispatch`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(dispatchRes.status).toBe(201);
    const assignmentId = dispatchRes.body.id;

    // Register rider (starts PENDING + adds DELIVERY_PARTNER role)
    const reg = await request(app)
      .post("/api/delivery/register")
      .set("Authorization", `Bearer ${riderToken}`)
      .send({
        vehicleType: "Two-Wheeler",
        vehicleNumber: "MH-17-AB-1234",
        licenseNumber: "MH17202500991",
        operatingCity: "Shrirampur",
      });
    expect(reg.status).toBe(201);
    const partnerId = reg.body.id;

    // Also register second rider and verify
    const reg2 = await request(app)
      .post("/api/delivery/register")
      .set("Authorization", `Bearer ${otherRiderToken}`)
      .send({ vehicleType: "Bicycle / Walker", operatingCity: "Shrirampur" });
    await request(app)
      .patch(`/api/delivery/admin/partners/${reg2.body.id}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    // Pending rider cannot access available pool
    const deniedPool = await request(app)
      .get("/api/delivery/available")
      .set("Authorization", `Bearer ${riderToken}`);
    expect(deniedPool.status).toBe(403);
    expect(deniedPool.body.error.code).toBe("PARTNER_NOT_VERIFIED");

    // Admin verifies rider
    await request(app)
      .patch(`/api/delivery/admin/partners/${partnerId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);

    // Verified rider sees pool WITHOUT customer private phone or exact drop street until accepted
    const pool = await request(app)
      .get("/api/delivery/available")
      .set("Authorization", `Bearer ${riderToken}`);
    expect(pool.status).toBe(200);
    const poolItem = pool.body.find((a: { id: string }) => a.id === assignmentId);
    expect(poolItem).toBeTruthy();
    expect(poolItem.dropAddress).toBeUndefined();
    expect(poolItem.customerPhone).toBeUndefined();

    // Rider accepts assignment -> now sees dropAddress & phone
    const accept = await request(app)
      .post(`/api/delivery/assignments/${assignmentId}/accept`)
      .set("Authorization", `Bearer ${riderToken}`);
    expect(accept.status).toBe(200);
    expect(accept.body.status).toBe("ACCEPTED");
    expect(accept.body.dropAddress).toBe("Bungalow 7, Ward 3, Shrirampur");
    expect(accept.body.customerPhone).toBe("9822033445");

    // Unauthorized other rider cannot update this assignment
    const intruder = await request(app)
      .patch(`/api/delivery/assignments/${assignmentId}/status`)
      .set("Authorization", `Bearer ${otherRiderToken}`)
      .send({ status: "PICKED_UP" });
    expect(intruder.status).toBe(403);

    // Rider picks up -> syncs ConsumerOrder to DISPATCHED
    await request(app)
      .patch(`/api/delivery/assignments/${assignmentId}/status`)
      .set("Authorization", `Bearer ${riderToken}`)
      .send({ status: "PICKED_UP" })
      .expect(200);

    const ordAfterPickup = await prisma.consumerOrder.findUnique({ where: { id: deliveryOrderId } });
    expect(ordAfterPickup?.status).toBe("DISPATCHED");

    // Attempting DELIVERED without proofOfDeliveryNote returns 400 POD_REQUIRED
    const missingPod = await request(app)
      .patch(`/api/delivery/assignments/${assignmentId}/status`)
      .set("Authorization", `Bearer ${riderToken}`)
      .send({ status: "DELIVERED" });
    expect(missingPod.status).toBe(400);
    expect(missingPod.body.error.code).toBe("POD_REQUIRED");

    // Deliver with Proof of Delivery -> marks assignment DELIVERED and ConsumerOrder COMPLETED + PAID_COD
    const delivered = await request(app)
      .patch(`/api/delivery/assignments/${assignmentId}/status`)
      .set("Authorization", `Bearer ${riderToken}`)
      .send({ status: "DELIVERED", proofOfDeliveryNote: "Handed over to recipient PIN-4920" });
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("DELIVERED");

    const ordAfterDeliver = await prisma.consumerOrder.findUnique({ where: { id: deliveryOrderId } });
    expect(ordAfterDeliver?.status).toBe("COMPLETED");
    expect(ordAfterDeliver?.paymentStatus).toBe("PAID_COD");

    // Rider logs route issue & Admin checks overview
    await request(app)
      .post("/api/delivery/issues")
      .set("Authorization", `Bearer ${riderToken}`)
      .send({ assignmentId, summary: "Heavy market traffic near Station Chowk" })
      .expect(201);

    const adminOverview = await request(app)
      .get("/api/delivery/admin/overview")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.assignments.some((a: { id: string }) => a.id === assignmentId)).toBe(true);
    expect(adminOverview.body.issues.length).toBeGreaterThanOrEqual(1);
  });
});

