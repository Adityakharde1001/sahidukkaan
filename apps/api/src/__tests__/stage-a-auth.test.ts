import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagea-${Date.now()}`;
const PRIMARY_EMAIL = `${RUN_TAG}-primary@example.test`;
const MIXED_CASE_EMAIL = `  StageA.Case.${Date.now()}@Example.Test  `;
const LOWER_MIXED_EMAIL = MIXED_CASE_EMAIL.trim().toLowerCase();
const ADMIN_MULTI_EMAIL = `${RUN_TAG}-multiadmin@example.test`;

let subcategoryId = "";
let createdBusinessId = "";

describe("Stage A — Database, Authentication & Multi-Role Session Hardening", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-a-test-category" },
      update: {},
      create: {
        name: "Stage A Test Category",
        slug: "stage-a-test-category",
      },
    });

    const sub = await prisma.subcategory.upsert({
      where: {
        categoryId_slug: {
          categoryId: cat.id,
          slug: "stage-a-test-sub",
        },
      },
      update: {},
      create: {
        name: "Stage A Subcategory",
        slug: "stage-a-test-sub",
        categoryId: cat.id,
      },
    });
    subcategoryId = sub.id;
  });

  afterAll(async () => {
    if (createdBusinessId) {
      await prisma.business.deleteMany({ where: { id: createdBusinessId } });
    }
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [PRIMARY_EMAIL, LOWER_MIXED_EMAIL, ADMIN_MULTI_EMAIL],
        },
      },
    });
    await prisma.category.deleteMany({ where: { slug: "stage-a-test-category" } });
    await prisma.$disconnect();
  });

  it("responds healthy on GET /health", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("signs up a customer, normalizes email, stores multi-role USER, and writes audit log", async () => {
    const res = await request(app).post("/api/auth/signup").send({
      fullName: "Stage A User",
      email: PRIMARY_EMAIL,
      password: "Password@123",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user.email).toBe(PRIMARY_EMAIL);
    expect(res.body.user.role).toBe("USER");
    expect(res.body.user.roles).toEqual(["USER"]);

    const log = await prisma.auditLog.findFirst({
      where: { actorId: res.body.user.id, action: "USER_SIGNUP" },
    });
    expect(log).not.toBeNull();
  });

  it("rejects duplicate emails with 409 EMAIL_TAKEN (case-insensitive)", async () => {
    const res = await request(app).post("/api/auth/signup").send({
      fullName: "Duplicate User",
      email: PRIMARY_EMAIL.toUpperCase(),
      password: "Password@123",
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_TAKEN");
  });

  it("normalizes mixed-case signup email and allows login", async () => {
    const signupRes = await request(app).post("/api/auth/signup").send({
      fullName: "Mixed Case",
      email: MIXED_CASE_EMAIL,
      password: "Password@123",
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.email).toBe(LOWER_MIXED_EMAIL);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: LOWER_MIXED_EMAIL.toUpperCase(),
      password: "Password@123",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe(LOWER_MIXED_EMAIL);
  });

  it("rejects unauthenticated and invalid tokens with 401 on /api/auth/me", async () => {
    const missing = await request(app).get("/api/auth/me");
    expect(missing.status).toBe(401);

    const forged = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid.jwt.token");
    expect(forged.status).toBe(401);
  });

  it("reads and updates profile via GET/PATCH /api/auth/me", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "Password@123",
    });
    const token = loginRes.body.token as string;

    const patchRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .send({
        fullName: "Stage A Updated",
        city: "Shrirampur",
        state: "Maharashtra",
        preferredLanguage: "mr",
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.fullName).toBe("Stage A Updated");
    expect(patchRes.body.user.city).toBe("Shrirampur");
    expect(patchRes.body.user.preferredLanguage).toBe("mr");

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.city).toBe("Shrirampur");
    expect(meRes.body.user.preferredLanguage).toBe("mr");
  });

  it("eliminates stale-JWT 403 after listing first business and preserves USER + OWNER multi-roles", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "Password@123",
    });
    const originalToken = loginRes.body.token as string;
    expect(loginRes.body.user.roles).toEqual(["USER"]);

    // Create a business as USER
    const createRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${originalToken}`)
      .send({
        name: `Stage A Store ${Date.now()}`,
        subcategoryId,
        address: "Main Road",
        area: "Ward 4",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });

    expect(createRes.status).toBe(201);
    createdBusinessId = createRes.body.id;

    // Crucial test: reuse the EXACT original token issued while user had only USER role!
    // requireAuth fetches live roles from PostgreSQL, so OWNER update succeeds immediately without relogin.
    const updateRes = await request(app)
      .patch(`/api/businesses/${createdBusinessId}`)
      .set("Authorization", `Bearer ${originalToken}`)
      .send({
        description: "Updated immediately with pre-upgrade token",
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.description).toBe("Updated immediately with pre-upgrade token");

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${originalToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.role).toBe("OWNER");
    expect(meRes.body.user.roles).toEqual(expect.arrayContaining(["USER", "OWNER"]));
  });

  it("changes password, revokes old tokens immediately, and honors server-side logout", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "Password@123",
    });
    const oldToken = loginRes.body.token as string;

    const changeRes = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${oldToken}`)
      .send({
        currentPassword: "Password@123",
        newPassword: "NewPassword@456",
      });
    expect(changeRes.status).toBe(200);
    const rotatedToken = changeRes.body.token as string;
    expect(rotatedToken).toBeTypeOf("string");

    // Old token must fail immediately
    const oldMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${oldToken}`);
    expect(oldMe.status).toBe(401);

    // Rotated token works cleanly
    const newMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${rotatedToken}`);
    expect(newMe.status).toBe(200);

    // Logout revokes the rotated token on the server
    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${rotatedToken}`);
    expect(logoutRes.status).toBe(200);

    const postLogoutMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${rotatedToken}`);
    expect(postLogoutMe.status).toBe(401);

    // Old password rejected, new password accepted
    const badLogin = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "Password@123",
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "NewPassword@456",
    });
    expect(goodLogin.status).toBe(200);
  });

  it("authorizes ADMIN routes via multi-role roles array and blocks unauthorized users", async () => {
    const regularLogin = await request(app).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "NewPassword@456",
    });
    const regularBlocked = await request(app)
      .get("/api/businesses/admin/verifications")
      .set("Authorization", `Bearer ${regularLogin.body.token}`);
    expect(regularBlocked.status).toBe(403);

    // Create a multi-role user where scalar role is USER, but roles includes ADMIN
    const hash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.create({
      data: {
        fullName: "Multi Role Admin",
        email: ADMIN_MULTI_EMAIL,
        passwordHash: hash,
        role: Role.USER,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: ADMIN_MULTI_EMAIL,
      password: "AdminPass@123",
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.roles).toEqual(["USER", "ADMIN"]);

    const adminAllowed = await request(app)
      .get("/api/businesses/admin/verifications")
      .set("Authorization", `Bearer ${adminLogin.body.token}`);
    expect(adminAllowed.status).toBe(200);
  });

  it("enforces IP rate limiting on auth endpoints returning 429 RATE_LIMITED", async () => {
    const limitedApp = createApp({ authRateLimitMax: 3 });

    for (let i = 0; i < 3; i++) {
      const attempt = await request(limitedApp).post("/api/auth/login").send({
        email: PRIMARY_EMAIL,
        password: "WrongPassword",
      });
      expect(attempt.status).toBe(401);
    }

    const throttled = await request(limitedApp).post("/api/auth/login").send({
      email: PRIMARY_EMAIL,
      password: "WrongPassword",
    });
    expect(throttled.status).toBe(429);
    expect(throttled.body.error.code).toBe("RATE_LIMITED");
  });
});

