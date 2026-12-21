import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagei-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUST_EMAIL = `${RUN_TAG}-cust@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let custToken = "";
let adminToken = "";
let custId = "";
let subcategoryId = "";
let bizId = "";
let serviceId = "";

describe("Stage I — In-App Notifications, Admin User Governance & Language Preferences", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-i-governance" },
      update: {},
      create: { name: "Stage I Governance", slug: "stage-i-governance" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-i-shops" } },
      update: {},
      create: { name: "Shops Stage I", slug: "stage-i-shops", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage I Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage I Owner",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    const custRes = await request(app).post("/api/auth/signup").send({
      fullName: "Stage I Customer",
      email: CUST_EMAIL,
      password: "Password@123",
    });
    custToken = custRes.body.token;
    custId = custRes.body.user.id;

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
        name: "Lokmanya Pustak Bhandar",
        subcategoryId,
        address: "College Road",
        area: "College Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        supportsOrdering: true,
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
      .send({ name: "Marathi Sahitya Pack", price: 350, itemType: "PRODUCT" });
    serviceId = svc.body.id;
  });

  it("creates persistent notifications on verification & orders, and handles read states", async () => {
    // Owner received verification notification
    const ownerNotifs1 = await request(app)
      .get("/api/notifications/mine")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerNotifs1.status).toBe(200);
    expect(ownerNotifs1.body.unreadCount).toBeGreaterThanOrEqual(1);

    const firstId = ownerNotifs1.body.items[0].id;
    await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .expect(200);

    // Customer orders item -> notifies owner, then owner accepts -> notifies customer
    const ord = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${custToken}`)
      .send({
        businessId: bizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId, quantity: 1 }],
      })
      .expect(201);

    await request(app)
      .patch(`/api/orders/${ord.body.id}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "ACCEPTED" })
      .expect(200);

    const custNotifs = await request(app)
      .get("/api/notifications/mine")
      .set("Authorization", `Bearer ${custToken}`);
    expect(custNotifs.status).toBe(200);
    expect(custNotifs.body.unreadCount).toBeGreaterThanOrEqual(1);

    await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${custToken}`)
      .expect(200);

    const custAfter = await request(app)
      .get("/api/notifications/mine")
      .set("Authorization", `Bearer ${custToken}`);
    expect(custAfter.body.unreadCount).toBe(0);
  });

  it("governs user roles and suspension with immediate token revocation", async () => {
    const usersList = await request(app)
      .get(`/api/admin/users?search=${CUST_EMAIL}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(usersList.status).toBe(200);
    expect(usersList.body.some((u: { id: string }) => u.id === custId)).toBe(true);

    // Admin prevents self-lockout
    const adminMe = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${adminToken}`);
    const selfSuspend = await request(app)
      .patch(`/api/admin/users/${adminMe.body.user.id}/governance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfSuspend.status).toBe(400);
    expect(selfSuspend.body.error.code).toBe("SELF_LOCKOUT_PREVENTED");

    // Admin suspends customer -> immediate 401/403 on existing JWT
    await request(app)
      .patch(`/api/admin/users/${custId}/governance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false, roles: ["USER"] })
      .expect(200);

    const suspendedMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${custToken}`);
    expect([401, 403]).toContain(suspendedMe.status);

    // Admin reinstates customer
    await request(app)
      .patch(`/api/admin/users/${custId}/governance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: true, roles: ["USER", "SUPPLIER"] })
      .expect(200);
  });
});

