import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";
import { S3StorageProvider } from "../modules/storage/storage.service";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stageb-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const STAFF_EMAIL = `${RUN_TAG}-staff@example.test`;
const STRANGER_EMAIL = `${RUN_TAG}-stranger@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let staffToken = "";
let strangerToken = "";
let adminToken = "";

let subcategoryId = "";
let createdCategoryId = "";
let foodBusinessId = "";
let wholesaleBusinessId = "";
let uploadedDocUrl = "";

describe("Stage B — Canonical Business Identity, Branches, Members, Verification & Storage", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-b-food" },
      update: {},
      create: { name: "Stage B Dining", slug: "stage-b-food" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-b-restaurants" } },
      update: {},
      create: { name: "Restaurants", slug: "stage-b-restaurants", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    // Seed accounts
    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage B Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    const ownerSignup = await request(app).post("/api/auth/signup").send({
      fullName: "Stage B Owner",
      email: OWNER_EMAIL,
      password: "Password@123",
    });
    ownerToken = ownerSignup.body.token;

    const staffSignup = await request(app).post("/api/auth/signup").send({
      fullName: "Stage B Staff",
      email: STAFF_EMAIL,
      password: "Password@123",
    });
    staffToken = staffSignup.body.token;

    const strangerSignup = await request(app).post("/api/auth/signup").send({
      fullName: "Stage B Stranger",
      email: STRANGER_EMAIL,
      password: "Password@123",
    });
    strangerToken = strangerSignup.body.token;

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: ADMIN_EMAIL,
      password: "AdminPass@123",
    });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    if (foodBusinessId) {
      await prisma.business.deleteMany({ where: { id: foodBusinessId } });
    }
    if (wholesaleBusinessId) {
      await prisma.business.deleteMany({ where: { id: wholesaleBusinessId } });
    }
    if (createdCategoryId) {
      await prisma.category.deleteMany({ where: { id: createdCategoryId } });
    }
    await prisma.category.deleteMany({ where: { slug: "stage-b-food" } });
    await prisma.user.deleteMany({
      where: { email: { in: [OWNER_EMAIL, STAFF_EMAIL, STRANGER_EMAIL, ADMIN_EMAIL] } },
    });

    // Cleanup uploaded local test document if saved to disk
    if (uploadedDocUrl.includes("/uploads/")) {
      const rel = uploadedDocUrl.split("/uploads/")[1];
      const target = path.resolve(process.cwd(), "uploads", rel);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }

    await prisma.$disconnect();
  });

  it("creates canonical business with Main Branch and hides PENDING business from public discovery", async () => {
    const res = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shrirampur Spice Bistro",
        subcategoryId,
        businessType: "FOOD",
        supportsOrdering: true,
        gstNumber: "27AABCS1429B1ZS",
        fssaiNumber: "11523001000123",
        address: "Station Road",
        area: "Ward 4",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });

    expect(res.status).toBe(201);
    foodBusinessId = res.body.id;
    expect(res.body.verificationStatus).toBe("SUBMITTED");
    expect(res.body.businessType).toBe("FOOD");
    expect(res.body.supportsOrdering).toBe(true);
    expect(res.body.branches).toHaveLength(1);
    expect(res.body.branches[0].isPrimary).toBe(true);

    // Public search MUST NOT expose PENDING listing
    const publicSearch = await request(app).get("/api/businesses?search=Shrirampur%20Spice");
    expect(publicSearch.status).toBe(200);
    expect(publicSearch.body.items.some((b: { id: string }) => b.id === foodBusinessId)).toBe(false);

    // Unauthenticated detail MUST return 404
    const anonDetail = await request(app).get(`/api/businesses/${foodBusinessId}`);
    expect(anonDetail.status).toBe(404);

    // Unauthenticated photos & branches MUST return 404 while PENDING
    const anonPhotos = await request(app).get(`/api/businesses/${foodBusinessId}/photos`);
    expect(anonPhotos.status).toBe(404);
    const anonBranches = await request(app).get(`/api/businesses/${foodBusinessId}/branches`);
    expect(anonBranches.status).toBe(404);

    // Authenticated Owner preview & /mine succeed
    const mine = await request(app)
      .get("/api/businesses/mine")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.some((b: { id: string }) => b.id === foodBusinessId)).toBe(true);

    const ownerPreview = await request(app)
      .get(`/api/businesses/${foodBusinessId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerPreview.status).toBe(200);
    expect(ownerPreview.body.id).toBe(foodBusinessId);
  });

  it("grants both OWNER and SUPPLIER roles on one identity when listing a WHOLESALER business", async () => {
    const res = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Shrirampur Agri Wholesale Mart",
        subcategoryId,
        businessType: "WHOLESALER",
        supportsWholesale: true,
        address: "Market Yard",
        area: "Mandi Area",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    expect(res.status).toBe(201);
    wholesaleBusinessId = res.body.id;

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.roles).toEqual(expect.arrayContaining(["USER", "OWNER", "SUPPLIER"]));
  });

  it("manages BusinessBranch lifecycle and enforces primary branch uniqueness", async () => {
    const createBranch = await request(app)
      .post(`/api/businesses/${foodBusinessId}/branches`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "College Road Branch",
        isPrimary: true,
        address: "Near RBNB College",
        area: "College Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });

    expect(createBranch.status).toBe(201);
    const branchId = createBranch.body.id;

    // Non-owner cannot add branch
    const forbidden = await request(app)
      .post(`/api/businesses/${foodBusinessId}/branches`)
      .set("Authorization", `Bearer ${strangerToken}`)
      .send({
        name: "Unauthorized Branch",
        address: "Nowhere",
        area: "Ward 1",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
      });
    expect(forbidden.status).toBe(403);

    const listRes = await request(app)
      .get(`/api/businesses/${foodBusinessId}/branches`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    const primaryCount = listRes.body.filter((br: { isPrimary: boolean }) => br.isPrimary).length;
    expect(primaryCount).toBe(1);

    // Delete second branch
    const delSecond = await request(app)
      .delete(`/api/businesses/${foodBusinessId}/branches/${branchId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(delSecond.status).toBe(200);

    // Cannot delete remaining sole active branch
    const remaining = await request(app)
      .get(`/api/businesses/${foodBusinessId}/branches`)
      .set("Authorization", `Bearer ${ownerToken}`);
    const soleBranchId = remaining.body[0].id;
    const delSole = await request(app)
      .delete(`/api/businesses/${foodBusinessId}/branches/${soleBranchId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(delSole.status).toBe(400);
    expect(delSole.body.error.code).toBe("SOLE_BRANCH_REQUIRED");
  });

  it("supports BusinessMember delegation and immediate revocation", async () => {
    const addRes = await request(app)
      .post(`/api/businesses/${foodBusinessId}/members`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        email: STAFF_EMAIL,
        memberRole: "MANAGER",
        canManageCatalogue: true,
      });
    expect(addRes.status).toBe(201);
    const memberId = addRes.body.id;

    // Delegated MANAGER can access /mine and PATCH the business
    const staffMine = await request(app)
      .get("/api/businesses/mine")
      .set("Authorization", `Bearer ${staffToken}`);
    expect(staffMine.status).toBe(200);
    expect(staffMine.body.some((b: { id: string }) => b.id === foodBusinessId)).toBe(true);

    const staffEdit = await request(app)
      .patch(`/api/businesses/${foodBusinessId}`)
      .set("Authorization", `Bearer ${staffToken}`)
      .send({ description: "Updated by authorised branch manager" });
    expect(staffEdit.status).toBe(200);

    // Revoke staff member -> access denied immediately
    const removeRes = await request(app)
      .delete(`/api/businesses/${foodBusinessId}/members/${memberId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(removeRes.status).toBe(200);

    const revokedEdit = await request(app)
      .patch(`/api/businesses/${foodBusinessId}`)
      .set("Authorization", `Bearer ${staffToken}`)
      .send({ description: "Should fail" });
    expect(revokedEdit.status).toBe(403);
  });

  it("uploads private verification docs, restricts access, and allows Admin review + public publish", async () => {
    // Reject unauthorized stranger upload
    const unauthUpload = await request(app)
      .post(`/api/businesses/${foodBusinessId}/documents`)
      .set("Authorization", `Bearer ${strangerToken}`)
      .field("documentType", "GST_CERTIFICATE")
      .field("title", "Fake Doc")
      .attach("file", Buffer.from("%PDF-1.4\n%test"), {
        filename: "doc.pdf",
        contentType: "application/pdf",
      });
    expect(unauthUpload.status).toBe(403);

    // Owner uploads real PDF compliance document
    const uploadRes = await request(app)
      .post(`/api/businesses/${foodBusinessId}/documents`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .field("documentType", "FSSAI_LICENSE")
      .field("title", "FSSAI Central License")
      .field("documentNumber", "11523001000123")
      .attach("file", Buffer.from("%PDF-1.4\n%valid-content"), {
        filename: "fssai.pdf",
        contentType: "application/pdf",
      });
    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.id;
    uploadedDocUrl = uploadRes.body.fileUrl;
    expect(uploadRes.body.status).toBe("PENDING");

    // Stranger cannot read private docs
    const strangerDocs = await request(app)
      .get(`/api/businesses/${foodBusinessId}/documents`)
      .set("Authorization", `Bearer ${strangerToken}`);
    expect(strangerDocs.status).toBe(403);

    // Non-admin cannot verify business or review document
    const nonAdminReview = await request(app)
      .patch(`/api/businesses/${foodBusinessId}/documents/${docId}/review`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "VERIFIED" });
    expect(nonAdminReview.status).toBe(403);

    // Admin reviews document and checks admin queues
    const adminDocReview = await request(app)
      .patch(`/api/businesses/${foodBusinessId}/documents/${docId}/review`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED", reviewerNotes: "Certificate verified" });
    expect(adminDocReview.status).toBe(200);
    expect(adminDocReview.body.status).toBe("VERIFIED");

    // Admin rejects first with reason, then verifies business
    const rejectRes = await request(app)
      .patch(`/api/businesses/${foodBusinessId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "REJECTED", reason: "Need clearer signboard photo" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.rejectionReason).toBe("Need clearer signboard photo");

    const verifyRes = await request(app)
      .patch(`/api/businesses/${foodBusinessId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verificationStatus).toBe("VERIFIED");

    // Public search & detail now return verified business, WITHOUT leaking private documents
    const pubSearch = await request(app).get("/api/businesses?search=Shrirampur%20Spice");
    expect(pubSearch.status).toBe(200);
    expect(pubSearch.body.items.some((b: { id: string }) => b.id === foodBusinessId)).toBe(true);

    const pubDetail = await request(app).get(`/api/businesses/${foodBusinessId}`);
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.body.documents).toBeUndefined();

    // Admin documents queue & audit logs contain real PostgreSQL entries
    const adminDocs = await request(app)
      .get("/api/businesses/admin/documents")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminDocs.status).toBe(200);
    expect(adminDocs.body.some((d: { id: string }) => d.id === docId)).toBe(true);

    const logs = await request(app)
      .get("/api/businesses/admin/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.some((l: { action: string }) => l.action === "BUSINESS_VERIFIED")).toBe(true);
  });

  it("enforces Admin-only Category/Subcategory CRUD and blocks deleting in-use categories", async () => {
    const blocked = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Unauthorized Cat" });
    expect(blocked.status).toBe(403);

    const catRes = await request(app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: `Stage B Category ${Date.now()}`, icon: "🧪" });
    expect(catRes.status).toBe(201);
    createdCategoryId = catRes.body.id;

    const subRes = await request(app)
      .post(`/api/categories/${createdCategoryId}/subcategories`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Test Sub" });
    expect(subRes.status).toBe(201);

    // Deleting category referenced by existing business fails cleanly with 409
    const parentCatRes = await prisma.subcategory.findUnique({ where: { id: subcategoryId } });
    const inUseDelete = await request(app)
      .delete(`/api/categories/${parentCatRes!.categoryId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(inUseDelete.status).toBe(409);
    expect(inUseDelete.body.error.code).toBe("CATEGORY_IN_USE");
  });

  it("validates S3StorageProvider configuration boundary and PutObject/DeleteObject calls", async () => {
    expect(
      () =>
        new S3StorageProvider({
          bucket: "",
          accessKeyId: "",
          secretAccessKey: "",
        })
    ).toThrow(/S3_CONFIG_MISSING|S3 storage driver is selected/);

    const mockSend = vi.fn().mockResolvedValue({});
    const s3 = new S3StorageProvider({
      bucket: "sahidukkaan-test-bucket",
      region: "ap-south-1",
      accessKeyId: "test-key",
      secretAccessKey: "test-secret",
      client: { send: mockSend } as never,
    });

    const url = await s3.uploadFile(
      {
        originalname: "storefront.jpg",
        mimetype: "image/jpeg",
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x4a, 0x46, 0x49, 0x46]),
      } as Express.Multer.File,
      "businesses"
    );

    expect(url).toMatch(/^https:\/\/sahidukkaan-test-bucket\.s3\.ap-south-1\.amazonaws\.com\/businesses\//);
    expect(mockSend).toHaveBeenCalledTimes(1);

    await s3.deleteFile(url);
    expect(mockSend).toHaveBeenCalledTimes(2);
  });
});

