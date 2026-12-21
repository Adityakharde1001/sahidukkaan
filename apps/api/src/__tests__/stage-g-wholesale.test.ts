import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `stageg-${Date.now()}`;
const SUPPLIER_EMAIL = `${RUN_TAG}-supplier@example.test`;
const RETAILER_EMAIL = `${RUN_TAG}-retailer@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let supplierToken = "";
let retailerToken = "";
let adminToken = "";
let subcategoryId = "";
let supplierBizId = "";
let productId = "";

describe("Stage G — Wholesale B2B Suppliers, MOQ SKUs, RFQs, GST Invoices & Disputes", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-g-wholesale" },
      update: {},
      create: { name: "Stage G Wholesale", slug: "stage-g-wholesale" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-g-grains" } },
      update: {},
      create: { name: "Wholesale Grains Stage G", slug: "stage-g-grains", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage G Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    supplierToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage G Supplier Owner",
        email: SUPPLIER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    retailerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage G Kirana Buyer",
        email: RETAILER_EMAIL,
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
      .set("Authorization", `Bearer ${supplierToken}`)
      .send({
        name: "Shrirampur Agro Commodities",
        subcategoryId,
        businessType: "WHOLESALER",
        phone: "9822099111",
        address: "Market Yard Plot 12",
        area: "Market Yard",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        gstNumber: "27AABCS1234F1Z2",
      });
    supplierBizId = bizRes.body.id;

    await request(app)
      .patch(`/api/businesses/${supplierBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" })
      .expect(200);
  });

  it("completes supplier onboarding, MOQ SKU creation, RFQ negotiation, PO + GST invoice & dispute resolution", async () => {
    // Onboard canonical Business as Supplier -> grants SUPPLIER role
    const onboard = await request(app)
      .post("/api/wholesale/suppliers/onboard")
      .set("Authorization", `Bearer ${supplierToken}`)
      .send({
        businessId: supplierBizId,
        gstNumber: "27AABCS1234F1Z2",
        deliveryCoverage: "Shrirampur, Rahata & Sangamner",
        tradeTerms: "Net 7 Days / RTGS",
        minOrderValue: 5000,
      });
    expect(onboard.status).toBe(201);

    const meRes = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${supplierToken}`);
    expect(meRes.body.user.roles).toEqual(expect.arrayContaining(["USER", "OWNER", "SUPPLIER"]));

    // Admin verifies supplier profile
    const verifySup = await request(app)
      .patch(`/api/wholesale/suppliers/${supplierBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" });
    expect(verifySup.status).toBe(200);
    expect(verifySup.body.verificationStatus).toBe("VERIFIED");

    // Supplier adds SKU with MOQ 10 and 5% GST
    const skuRes = await request(app)
      .post("/api/wholesale/products")
      .set("Authorization", `Bearer ${supplierToken}`)
      .send({
        businessId: supplierBizId,
        name: "Sharbati Wheat Grade A",
        sku: `WHT-${Date.now().toString().slice(-4)}`,
        brand: "Deccan Gold",
        categoryName: "Grains & Pulses",
        unit: "Sack",
        packSize: "50 Kg Bag",
        wholesalePrice: 1800,
        moq: 10,
        gstRatePercent: 5,
        bulkTiers: [{ minQty: 25, discountPercent: 4 }],
      });
    expect(skuRes.status).toBe(201);
    productId = skuRes.body.id;

    // Below-MOQ RFQ fails cleanly with 400 MOQ_NOT_MET
    const lowRfq = await request(app)
      .post("/api/wholesale/rfqs")
      .set("Authorization", `Bearer ${retailerToken}`)
      .send({
        productId,
        requestedQty: 5,
        message: "Can I order 5 bags only?",
      });
    expect(lowRfq.status).toBe(400);
    expect(lowRfq.body.error.code).toBe("MOQ_NOT_MET");

    // Valid RFQ for 20 bags
    const rfqRes = await request(app)
      .post("/api/wholesale/rfqs")
      .set("Authorization", `Bearer ${retailerToken}`)
      .send({
        productId,
        requestedQty: 20,
        targetUnitPrice: 1700,
        deliveryAddress: "Kirana Bazar, Shrirampur",
        message: "Monthly kirana restock — can you quote ₹1700/bag for 20 bags?",
      });
    expect(rfqRes.status).toBe(201);
    const rfqId = rfqRes.body.id;

    // Supplier counter-offers ₹1750/bag
    const counter = await request(app)
      .post(`/api/wholesale/rfqs/${rfqId}/negotiate`)
      .set("Authorization", `Bearer ${supplierToken}`)
      .send({
        proposedUnitPrice: 1750,
        message: "Best wholesale rate with free yard loading is ₹1750/bag.",
      });
    expect(counter.status).toBe(200);
    expect(counter.body.status).toBe("RESPONDED");
    expect(Number(counter.body.quotedUnitPrice)).toBe(1750);

    // Retailer accepts -> creates WholesaleOrder (20 * 1750 = 35000, +5% GST = 1750 => total 36750) + GST Invoice
    const accept = await request(app)
      .patch(`/api/wholesale/rfqs/${rfqId}/decision`)
      .set("Authorization", `Bearer ${retailerToken}`)
      .send({ decision: "ACCEPT" });
    expect(accept.status).toBe(200);
    expect(accept.body.quotation.status).toBe("ACCEPTED");
    const poId = accept.body.order.id;
    expect(Number(accept.body.order.subtotal)).toBe(35000);
    expect(Number(accept.body.order.gstAmount)).toBe(1750);
    expect(Number(accept.body.order.totalAmount)).toBe(36750);
    expect(accept.body.order.invoice.invoiceNumber).toMatch(/^INV-B2B-/);

    // Must NOT appear in consumer orders (/api/orders/mine)
    const consumerOrders = await request(app)
      .get("/api/orders/mine")
      .set("Authorization", `Bearer ${retailerToken}`);
    expect(consumerOrders.status).toBe(200);
    expect(consumerOrders.body.length).toBe(0);

    // Supplier updates status to DELIVERED and paymentReconciled = true
    const fulfil = await request(app)
      .patch(`/api/wholesale/orders/${poId}/status`)
      .set("Authorization", `Bearer ${supplierToken}`)
      .send({ status: "DELIVERED", paymentReconciled: true });
    expect(fulfil.status).toBe(200);
    expect(fulfil.body.status).toBe("DELIVERED");
    expect(fulfil.body.paymentReconciled).toBe(true);
    expect(fulfil.body.invoice.paidAt).toBeTruthy();

    // Dispute raised and resolved by Admin
    const dispute = await request(app)
      .post("/api/wholesale/disputes")
      .set("Authorization", `Bearer ${retailerToken}`)
      .send({
        targetType: "WHOLESALE_ORDER",
        wholesaleOrderId: poId,
        reason: "1 torn grain sack on arrival",
        details: "Bag #18 had minor tear; supplier agreed to credit note.",
      });
    expect(dispute.status).toBe(201);

    const resolve = await request(app)
      .patch(`/api/wholesale/admin/disputes/${dispute.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "RESOLVED", resolutionNote: "Verified ₹500 credit note settled." });
    expect(resolve.status).toBe(200);
    expect(resolve.body.status).toBe("RESOLVED");
  });
});

