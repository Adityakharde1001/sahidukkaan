-- CreateEnum
CREATE TYPE "ConsumerFulfilmentType" AS ENUM ('DELIVERY', 'PICKUP', 'DINE_IN');

-- CreateEnum
CREATE TYPE "ConsumerOrderStatus" AS ENUM ('PENDING', 'ACCEPTED', 'PROCESSING', 'READY', 'DISPATCHED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID_COD', 'PAID_ONLINE', 'REFUNDED', 'FAILED');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED');

-- AlterTable
ALTER TABLE "BusinessService" ADD COLUMN     "addons" JSONB,
ADD COLUMN     "categoryName" TEXT NOT NULL DEFAULT 'General',
ADD COLUMN     "dietaryType" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "isAvailable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "itemType" TEXT NOT NULL DEFAULT 'SERVICE',
ADD COLUMN     "stockQty" INTEGER,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "variants" JSONB;

-- CreateTable
CREATE TABLE "ConsumerOrder" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "branchId" TEXT,
    "fulfilmentType" "ConsumerFulfilmentType" NOT NULL DEFAULT 'PICKUP',
    "status" "ConsumerOrderStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" TEXT NOT NULL DEFAULT 'CASH_ON_DELIVERY',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "deliveryAddress" TEXT,
    "customerPhone" TEXT,
    "notes" TEXT,
    "subtotal" DECIMAL(10,2) NOT NULL,
    "discountAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "promoCode" TEXT,
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsumerOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsumerOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "serviceId" TEXT,
    "itemName" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "variantName" TEXT,
    "addonsSummary" TEXT,
    "lineTotal" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "ConsumerOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookingRequest" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bookingType" TEXT NOT NULL DEFAULT 'TABLE',
    "bookingDate" TIMESTAMP(3) NOT NULL,
    "partySize" INTEGER NOT NULL DEFAULT 2,
    "customerPhone" TEXT NOT NULL,
    "notes" TEXT,
    "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "merchantNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BookingRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ConsumerOrder_orderNumber_key" ON "ConsumerOrder"("orderNumber");

-- CreateIndex
CREATE INDEX "ConsumerOrder_customerId_idx" ON "ConsumerOrder"("customerId");

-- CreateIndex
CREATE INDEX "ConsumerOrder_businessId_idx" ON "ConsumerOrder"("businessId");

-- CreateIndex
CREATE INDEX "ConsumerOrder_status_idx" ON "ConsumerOrder"("status");

-- CreateIndex
CREATE INDEX "ConsumerOrderItem_orderId_idx" ON "ConsumerOrderItem"("orderId");

-- CreateIndex
CREATE INDEX "BookingRequest_businessId_idx" ON "BookingRequest"("businessId");

-- CreateIndex
CREATE INDEX "BookingRequest_userId_idx" ON "BookingRequest"("userId");

-- CreateIndex
CREATE INDEX "BusinessService_itemType_idx" ON "BusinessService"("itemType");

-- AddForeignKey
ALTER TABLE "ConsumerOrder" ADD CONSTRAINT "ConsumerOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsumerOrder" ADD CONSTRAINT "ConsumerOrder_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsumerOrderItem" ADD CONSTRAINT "ConsumerOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ConsumerOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsumerOrderItem" ADD CONSTRAINT "ConsumerOrderItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "BusinessService"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BookingRequest" ADD CONSTRAINT "BookingRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
