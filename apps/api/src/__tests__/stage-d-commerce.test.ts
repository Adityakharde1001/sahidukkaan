import { beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { Role, prisma } from "@sahidukkaan/database";
import { createApp } from "../app";

const app = createApp({ authRateLimitMax: 200 });

const RUN_TAG = `staged-${Date.now()}`;
const OWNER_EMAIL = `${RUN_TAG}-owner@example.test`;
const CUSTOMER_EMAIL = `${RUN_TAG}-customer@example.test`;
const ADMIN_EMAIL = `${RUN_TAG}-admin@example.test`;

let ownerToken = "";
let customerToken = "";
let adminToken = "";
let subcategoryId = "";
let diningBizId = "";
let noBookingBizId = "";

let dishItemId = "";
let unavailableItemId = "";
let nonPriceItemId = "";
let throwawayItemId = "";

describe("Stage D — Catalogue, Operating Hours, Consumer Orders & Bookings", () => {
  beforeAll(async () => {
    const dbCheck = await prisma.$queryRaw<Array<{ current_database: string }>>`
      SELECT current_database()
    `;
    expect(dbCheck[0]?.current_database).toBe("sahidukkaan_test");

    const cat = await prisma.category.upsert({
      where: { slug: "stage-d-dining" },
      update: {},
      create: { name: "Food & Dining Stage D", slug: "stage-d-dining" },
    });

    const sub = await prisma.subcategory.upsert({
      where: { categoryId_slug: { categoryId: cat.id, slug: "stage-d-restaurant" } },
      update: {},
      create: { name: "Restaurants Stage D", slug: "stage-d-restaurant", categoryId: cat.id },
    });
    subcategoryId = sub.id;

    const adminHash = await bcrypt.hash("AdminPass@123", 10);
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        fullName: "Stage D Admin",
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        roles: [Role.USER, Role.ADMIN],
      },
    });

    ownerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage D Merchant",
        email: OWNER_EMAIL,
        password: "Password@123",
      })
    ).body.token;

    customerToken = (
      await request(app).post("/api/auth/signup").send({
        fullName: "Stage D Diner",
        email: CUSTOMER_EMAIL,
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
        name: "Sahi Rasoi Shrirampur",
        subcategoryId,
        businessType: "FOOD",
        phone: "9822011223",
        address: "Station Road, Shrirampur",
        area: "Station Road",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        supportsOrdering: true,
        supportsBookings: true,
        supportsDelivery: true,
      });
    expect(biz1.status).toBe(201);
    diningBizId = biz1.body.id;

    const v1 = await request(app)
      .patch(`/api/businesses/${diningBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" });
    expect(v1.status).toBe(200);

    const biz2 = await request(app)
      .post("/api/businesses")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "No Booking Kirana",
        subcategoryId,
        businessType: "RETAIL",
        phone: "9822044556",
        address: "Tilak Nagar, Shrirampur",
        area: "Tilak Nagar",
        city: "Shrirampur",
        state: "Maharashtra",
        pincode: "413709",
        supportsOrdering: true,
        supportsBookings: false,
      });
    expect(biz2.status).toBe(201);
    noBookingBizId = biz2.body.id;

    const v2 = await request(app)
      .patch(`/api/businesses/${noBookingBizId}/verify`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED" });
    expect(v2.status).toBe(200);
  });

  it("manages rich catalogue items with variants, addons, stock & visibility", async () => {
    const createDish = await request(app)
      .post(`/api/businesses/${diningBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Paneer Tikka Masala",
        description: "Rich smoky gravy with chargrilled cottage cheese",
        price: 220,
        itemType: "DISH",
        categoryName: "Main Course",
        dietaryType: "VEG",
        variants: [
          { name: "Half", priceDelta: -60 },
          { name: "Full", priceDelta: 0 },
        ],
        addons: [{ name: "Extra Paneer", price: 50 }],
        stockQty: 5,
        isAvailable: true,
      });
    expect(createDish.status).toBe(201);
    dishItemId = createDish.body.id;

    const createUnavailable = await request(app)
      .post(`/api/businesses/${diningBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Seasonal Mango Lassi",
        price: 100,
        itemType: "DISH",
        categoryName: "Beverages",
        dietaryType: "VEG",
        isAvailable: false,
      });
    expect(createUnavailable.status).toBe(201);
    unavailableItemId = createUnavailable.body.id;

    const createNonPrice = await request(app)
      .post(`/api/businesses/${diningBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Custom Banquet Catering Inquiry",
        itemType: "SERVICE",
        categoryName: "Catering",
        isAvailable: true,
      });
    expect(createNonPrice.status).toBe(201);
    nonPriceItemId = createNonPrice.body.id;

    const createTemp = await request(app)
      .post(`/api/businesses/${diningBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Temp Masala Papad",
        price: 40,
        itemType: "DISH",
        categoryName: "Starters",
      });
    throwawayItemId = createTemp.body.id;

    const patchRes = await request(app)
      .patch(`/api/businesses/${diningBizId}/services/${throwawayItemId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ price: 45 });
    expect(patchRes.status).toBe(200);
    expect(Number(patchRes.body.price)).toBe(45);

    const delRes = await request(app)
      .delete(`/api/businesses/${diningBizId}/services/${throwawayItemId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(delRes.status).toBe(200);

    // Public viewer only sees isAvailable: true items
    const pubList = await request(app).get(`/api/businesses/${diningBizId}/services`);
    expect(pubList.status).toBe(200);
    const pubIds = pubList.body.map((s: { id: string }) => s.id);
    expect(pubIds).toContain(dishItemId);
    expect(pubIds).toContain(nonPriceItemId);
    expect(pubIds).not.toContain(unavailableItemId);

    // Owner sees all items including unavailable
    const ownerList = await request(app)
      .get(`/api/businesses/${diningBizId}/services`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerList.body.some((s: { id: string }) => s.id === unavailableItemId)).toBe(true);
  });

  it("bulk saves weekly 7-day operating hours", async () => {
    const days = [
      { dayOfWeek: "MONDAY", openTime: "10:00", closeTime: "22:30", isClosed: false },
      { dayOfWeek: "TUESDAY", openTime: "10:00", closeTime: "22:30", isClosed: false },
      { dayOfWeek: "WEDNESDAY", openTime: "10:00", closeTime: "22:30", isClosed: false },
      { dayOfWeek: "THURSDAY", openTime: "10:00", closeTime: "22:30", isClosed: false },
      { dayOfWeek: "FRIDAY", openTime: "10:00", closeTime: "23:00", isClosed: false },
      { dayOfWeek: "SATURDAY", openTime: "10:00", closeTime: "23:30", isClosed: false },
      { dayOfWeek: "SUNDAY", openTime: "00:00", closeTime: "00:00", isClosed: true },
    ];

    const res = await request(app)
      .put(`/api/businesses/${diningBizId}/hours`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ hours: days });
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(7);

    const detail = await request(app).get(`/api/businesses/${diningBizId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.hours.length).toBe(7);
    const sunday = detail.body.hours.find((h: { dayOfWeek: string }) => h.dayOfWeek === "SUNDAY");
    expect(sunday.isClosed).toBe(true);
  });

  it("enforces server pricing, stock decrement/restoration & order lifecycle rules", async () => {
    // Reject DELIVERY without deliveryAddress
    const missingAddr = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "DELIVERY",
        items: [{ serviceId: dishItemId, quantity: 1 }],
      });
    expect(missingAddr.status).toBe(400);
    expect(missingAddr.body.error.code).toBe("DELIVERY_ADDRESS_REQUIRED");

    // Reject unavailable item
    const unavailRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: unavailableItemId, quantity: 1 }],
      });
    expect(unavailRes.status).toBe(409);
    expect(unavailRes.body.error.code).toBe("ITEM_UNAVAILABLE");

    // Reject non-priceable service
    const nonPriceRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: nonPriceItemId, quantity: 1 }],
      });
    expect(nonPriceRes.status).toBe(400);
    expect(nonPriceRes.body.error.code).toBe("ITEM_NOT_PRICEABLE");

    // Reject excess stock (stockQty = 5)
    const lowStockRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: dishItemId, quantity: 6 }],
      });
    expect(lowStockRes.status).toBe(409);
    expect(lowStockRes.body.error.code).toBe("INSUFFICIENT_STOCK");

    // Valid order: Paneer Tikka Masala (220) + Half (-60) + Extra Paneer (+50) = 210 * 2 = 420
    const orderRes = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "DELIVERY",
        deliveryAddress: "Flat 4, Ward 2, Shrirampur",
        customerPhone: "9822001100",
        items: [
          {
            serviceId: dishItemId,
            quantity: 2,
            variantName: "Half",
            addonNames: ["Extra Paneer"],
          },
        ],
      });
    expect(orderRes.status).toBe(201);
    expect(Number(orderRes.body.totalAmount)).toBe(420);
    const firstOrderId = orderRes.body.id;

    // Verify stock decremented from 5 to 3
    const svcAfterOrder = await prisma.businessService.findUnique({ where: { id: dishItemId } });
    expect(svcAfterOrder?.stockQty).toBe(3);

    // Second order for cancellation test (qty: 1 => stock becomes 2)
    const order2Res = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        businessId: diningBizId,
        fulfilmentType: "PICKUP",
        items: [{ serviceId: dishItemId, quantity: 1 }],
      });
    expect(order2Res.status).toBe(201);
    const order2Id = order2Res.body.id;

    // Customer self-cancels order 2 while PENDING => stock restores from 2 -> 3
    const cancelRes = await request(app)
      .patch(`/api/orders/${order2Id}/status`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ status: "CANCELLED", cancellationReason: "Changed mind" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe("CANCELLED");

    const svcAfterCancel = await prisma.businessService.findUnique({ where: { id: dishItemId } });
    expect(svcAfterCancel?.stockQty).toBe(3);

    // Merchant progresses first order ACCEPTED -> PROCESSING -> COMPLETED
    await request(app)
      .patch(`/api/orders/${firstOrderId}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "ACCEPTED" })
      .expect(200);

    await request(app)
      .patch(`/api/orders/${firstOrderId}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "PROCESSING" })
      .expect(200);

    // Customer cannot cancel once PROCESSING
    const lateCancel = await request(app)
      .patch(`/api/orders/${firstOrderId}/status`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({ status: "CANCELLED" });
    expect(lateCancel.status).toBe(400);
    expect(lateCancel.body.error.code).toBe("CANCEL_WINDOW_PASSED");

    const completeRes = await request(app)
      .patch(`/api/orders/${firstOrderId}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "COMPLETED" });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.status).toBe("COMPLETED");
    expect(completeRes.body.paymentStatus).toBe("PAID_COD");

    const myOrders = await request(app)
      .get("/api/orders/mine")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(myOrders.status).toBe(200);
    expect(myOrders.body.length).toBe(2);
  });

  it("enforces booking capabilities and merchant confirmation flow", async () => {
    // Pick next Monday 14:00 IST (guaranteed future & open in diningBizId operating hours)
    const d = new Date(Date.now() + 86_400_000);
    while (d.getUTCDay() !== 1) {
      d.setTime(d.getTime() + 86_400_000);
    }
    const ymd = d.toISOString().slice(0, 10);
    const futureIso = new Date(`${ymd}T14:00:00.000+05:30`).toISOString();

    const disabledRes = await request(app)
      .post(`/api/businesses/${noBookingBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "TABLE",
        bookingDate: futureIso,
        partySize: 4,
        customerPhone: "9822001100",
      });
    expect(disabledRes.status).toBe(400);
    expect(disabledRes.body.error.code).toBe("BOOKINGS_DISABLED");

    const createBooking = await request(app)
      .post(`/api/businesses/${diningBizId}/bookings`)
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        bookingType: "TABLE",
        bookingDate: futureIso,
        partySize: 4,
        customerPhone: "9822001100",
        notes: "Window table if available",
      });
    expect(createBooking.status).toBe(201);
    const bookingId = createBooking.body.id;

    const myBookings = await request(app)
      .get("/api/bookings/mine")
      .set("Authorization", `Bearer ${customerToken}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.some((b: { id: string }) => b.id === bookingId)).toBe(true);

    const bizBookings = await request(app)
      .get(`/api/businesses/${diningBizId}/bookings`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(bizBookings.status).toBe(200);
    expect(bizBookings.body.some((b: { id: string }) => b.id === bookingId)).toBe(true);

    const confirmRes = await request(app)
      .patch(`/api/bookings/${bookingId}/status`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "CONFIRMED", merchantNote: "Table 3 reserved for you" });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe("CONFIRMED");
  });
});
