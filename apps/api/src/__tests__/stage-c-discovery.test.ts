import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stagec-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUSTOMER_EMAIL = `${RUN_TAG}-customer@example.test`;
const CLAIMANT_EMAIL = `${RUN_TAG}-claimant@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let customerToken = "";
let claimantToken = "";
let adminToken = "";

let subcategoryId = "";
let nearBusinessId = "";
let farBusinessId = "";
let unclaimedBusinessId = "";

// Reference coords: Shrirampur Station Road (19.6195, 74.6565)
const SHRIRAMPUR_LAT = 19.6195;
const SHRIRAMPUR_LNG = 74.6565;

describe("Stage C — Geo Search, Suggestions, Bookmarks, Enquiries, Claims & Reviews", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-c-discovery" },
      update: {},
      create: { name: "Stage C Discovery", slug: "stage-c-discovery" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-c-dining" } },
      update: {},
      create: { name: "Family Dining", slug: "stage-c-dining", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage C Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage C Owner",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    customerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage C Customer",
        email: CUSTOMER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    claimantToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage C Claimant",
        email: CLAIMANT_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    adminToken = (
      await request(app).post("/api/auth/login").send({
        email: ADMIN_EMAIL,
        password: "AdminPass@123",
      })
    ).body.token;

    // Create 2 businesses (near Shrirampur vs far Pune ~155km away) + 1 unclaimed listing
    const nearRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Sai Biryani House",
        subcategoryId,
        businessType: "FOOD",
        address: "Shivaji Chowk",
        area: "Main Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        latitude: 19.6202,
        longitude: 74.6572,
      });
    nearBusinessId = nearRes.body.id;

    // Add a BusinessService so search by dish/service finds it!
    await prisma.businessService.create({
      data: {
        businessId: nearBusinessId,
        name: "Hyderabadi Dum Biryani",
        description: "Authentic slow-cooked biryani",
        price: 220,
      },
    });

    const farRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Pune Royal Kitchen",
        subcategoryId,
        businessType: "FOOD",
        address: "FC Road",
        area: "Deccan",
        city: "Pune",
        state: "Maharashtra",
        pincode: "411004",
        latitude: 18.5204,
        longitude: 73.8567,
      });
    farBusinessId = farRes.body.id;

    const unclaimedRes = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Civic Heritage Bakery",
        subcategoryId,
        address: "Belapur Road",
        area: "Belapur Naka",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    unclaimedBusinessId = unclaimedRes.body.id;
    await prisma.business.update({
      where: { id: unclaimedBusinessId },
      data: { isClaimed: false },
    });

    // Verify all three so public discovery indexes them
    for (const id of [nearBusinessId, farBusinessId, unclaimedBusinessId]) {
      await request(app)
        .patch(`/api/businesses/${id}/verify`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "VERIFIED" });
    }
  });

  afterAll(async () => {
    await prisma.business.deleteMany({
      where: { id: { in: [nearBusinessId, farBusinessId, unclaimedBusinessId] } },
    });
    await prisma.category.deleteMany({ where: { slug: "stage-c-discovery" } });
    await prisma.user.deleteMany({
      where: { email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL, CLAIMANT_EMAIL, ADMIN_EMAIL] } },
    });
    await prisma.$disconnect();
  });

  it("supports server-side geo radius filtering, nearest sort, service search, and grouped suggestions", async () => {
    // Natural-language query matching service + city
    const serviceSearch = await request(app).get(
      "/api/businesses?search=best%20biryani%20in%20shrirampur"
    );
    expect(serviceSearch.status).toBe(200);
    expect(serviceSearch.body.items.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);

    // Within 5km of Shrirampur excludes Pune business (~155km) BEFORE pagination
    const geoRes = await request(app).get(
      `/api/businesses?lat=${SHRIRAMPUR_LAT}&lng=${SHRIRAMPUR_LNG}&radiusKm=5&sort=nearest`
    );
    expect(geoRes.status).toBe(200);
    expect(geoRes.body.items.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);
    expect(geoRes.body.items.some((b: { id: string }) => b.id === farBusinessId)).toBe(false);
    const matchedNear = geoRes.body.items.find((b: { id: string }) => b.id === nearBusinessId);
    expect(matchedNear.distanceKm).toBeLessThan(1);

    // Grouped suggestions return Business + Category + Service
    const suggest = await request(app).get("/api/businesses/suggestions?q=Biryani");
    expect(suggest.status).toBe(200);
    expect(suggest.body.businesses.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);
    expect(suggest.body.services.some((s: { name: string }) => s.name.includes("Biryani"))).toBe(true);
  });

  it("blocks owner self-review, allows customer review + merchant reply, and hides reported review on Admin action", async () => {
    // Owner self-review MUST return 403 SELF_REVIEW_FORBIDDEN
    const selfReview = await request(app)
      .post(`/api/businesses/${nearBusinessId}/reviews`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ rating: 5, comment: "Great place (self)" });
    expect(selfReview.status).toBe(403);
    expect(selfReview.body.error.code).toBe("SELF_REVIEW_FORBIDDEN");

    // Customer submits real review
    const custReview = await request(app)
      .post(`/api/businesses/${nearBusinessId}/reviews`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ rating: 4, comment: "Delicious biryani and hygienic dining" });
    expect(custReview.status).toBe(201);
    const reviewId = custReview.body.id;

    // Owner replies publicly
    const replyRes = await request(app)
      .post(`/api/businesses/${nearBusinessId}/reviews/${reviewId}/reply`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ reply: "Thank you for visiting Sai Biryani House!" });
    expect(replyRes.status).toBe(200);
    expect(replyRes.body.merchantReply).toBe("Thank you for visiting Sai Biryani House!");

    // Stranger cannot reply as merchant
    const badReply = await request(app)
      .post(`/api/businesses/${nearBusinessId}/reviews/${reviewId}/reply`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ reply: "Fake owner reply" });
    expect(badReply.status).toBe(403);

    // Report review & Admin hides it -> avgRating/reviewCount recalculates atomically
    const repRes = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        targetType: "REVIEW",
        reviewId,
        reason: "Off-topic test review",
      });
    expect(repRes.status).toBe(201);

    const resolveRes = await request(app)
      .patch(`/api/reports/admin/${repRes.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "RESOLVED", hideReview: true, adminNotes: "Hidden during Stage C test" });
    expect(resolveRes.status).toBe(200);

    const pubDetail = await request(app).get(`/api/businesses/${nearBusinessId}`);
    expect(pubDetail.body.reviewCount).toBe(0);
    expect(pubDetail.body.reviews).toHaveLength(0);
  });

  it("syncs SavedBusiness bookmarks and BusinessEnquiry inbox/replies in PostgreSQL", async () => {
    const saveRes = await request(app)
      .post(`/api/saved/${nearBusinessId}`)
      .set("Authorization", `Bearer ${customerToken}`);
    expect(saveRes.status).toBe(201);

    const listSaved = await request(app)
      .get("/api/saved")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(listSaved.status).toBe(200);
    expect(listSaved.body.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);

    const delSaved = await request(app)
      .delete(`/api/saved/${nearBusinessId}`)
      .set("Authorization", `Bearer ${customerToken}`);
    expect(delSaved.status).toBe(200);

    // Customer sends enquiry
    const enqRes = await request(app)
      .post(`/api/businesses/${nearBusinessId}/enquiries`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        customerName: "Stage C Customer",
        customerPhone: "9822011223",
        message: "Do you cater family events for 40 guests?",
      });
    expect(enqRes.status).toBe(201);
    const enquiryId = enqRes.body.id;

    // Customer sees own sent enquiries
    const myEnqs = await request(app)
      .get("/api/enquiries/mine")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(myEnqs.status).toBe(200);
    expect(myEnqs.body.some((e: { id: string }) => e.id === enquiryId)).toBe(true);

    // Merchant views and replies
    const bizEnqs = await request(app)
      .get(`/api/businesses/${nearBusinessId}/enquiries`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(bizEnqs.status).toBe(200);

    const enqReply = await request(app)
      .patch(`/api/businesses/${nearBusinessId}/enquiries/${enquiryId}/reply`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ reply: "Yes, we offer family catering starting at ₹250/plate.", status: "RESPONDED" });
    expect(enqReply.status).toBe(200);
    expect(enqReply.body.status).toBe("RESPONDED");
  });

  it("handles claiming an unclaimed business and Admin approval transferring ownership", async () => {
    const claimRes = await request(app)
      .post(`/api/businesses/${unclaimedBusinessId}/claim`)
      .set("Authorization", `Bearer ${claimantToken}`)
      .send({
        businessPhone: "9822099887",
        evidenceNote: "I hold the registered Gumasta licence #SRM-8821 for Civic Heritage Bakery.",
      });
    expect(claimRes.status).toBe(201);
    const claimId = claimRes.body.id;

    const claimsQueue = await request(app)
      .get("/api/admin/claims?status=PENDING")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(claimsQueue.status).toBe(200);
    expect(claimsQueue.body.some((c: { id: string }) => c.id === claimId)).toBe(true);

    const approve = await request(app)
      .patch(`/api/admin/claims/${claimId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "APPROVED", reviewerNotes: "Ownership verified" });
    expect(approve.status).toBe(200);
    expect(approve.body.status).toBe("APPROVED");

    // Claimant now owns the business and has OWNER role
    const claimantMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${claimantToken}`);
    expect(claimantMe.body.user.roles).toEqual(expect.arrayContaining(["USER", "OWNER"]));

    // Attempting a second claim on now-claimed listing fails cleanly with 409 ALREADY_CLAIMED
    const secondClaim = await request(app)
      .post(`/api/businesses/${unclaimedBusinessId}/claim`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        evidenceNote: "Duplicate claim attempt for test coverage.",
      });
    expect(secondClaim.status).toBe(409);
    expect(secondClaim.body.error.code).toBe("ALREADY_CLAIMED");
  });

  it("filters by subcategorySlug, discovers active branch cities strictly, and avoids silent cross-town fallback", async () => {
    // 1. Subcategory slug query finds our verified business without needing categorySlug
    const subSlugRes = await request(app).get(
      "/api/businesses?subcategorySlug=stage-c-dining&city=Shrirampur"
    );
    expect(subSlugRes.status).toBe(200);
    expect(subSlugRes.body.items.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);
    expect(subSlugRes.body.items.some((b: { id: string }) => b.id === farBusinessId)).toBe(false);

    // 2. Add an active Shirdi branch onto the canonical Shrirampur business
    const branchRes = await request(app)
      .post(`/api/businesses/${nearBusinessId}/branches`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shirdi Temple Road Express",
        address: "Pimpalwadi Road, Near Temple Gate",
        area: "Pimpalwadi",
        city: "Shirdi",
        state: "Maharashtra",
        pincode: "423109",
      });
    expect(branchRes.status).toBe(201);

    const shirdiRes = await request(app).get(
      "/api/businesses?subcategorySlug=stage-c-dining&city=Shirdi"
    );
    expect(shirdiRes.status).toBe(200);
    expect(shirdiRes.body.items.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);
    expect(shirdiRes.body.items.some((b: { id: string }) => b.id === farBusinessId)).toBe(false);

    // Suggestions endpoint also matches active branch city
    const shirdiSuggest = await request(app).get(
      "/api/businesses/suggestions?q=Biryani&city=Shirdi"
    );
    expect(shirdiSuggest.status).toBe(200);
    expect(shirdiSuggest.body.businesses.some((b: { id: string }) => b.id === nearBusinessId)).toBe(true);

    // 3. Unrelated city returns genuine empty results (no silent fallback!)
    const nashikRes = await request(app).get(
      "/api/businesses?subcategorySlug=stage-c-dining&city=Nashik"
    );
    expect(nashikRes.status).toBe(200);
    expect(nashikRes.body.total).toBe(0);
    expect(nashikRes.body.items).toHaveLength(0);
  });
});


