-- DropIndex
DROP INDEX "Booking_bookingDate_idx";

-- DropIndex
DROP INDEX "Booking_restaurantId_idx";

-- DropIndex
DROP INDEX "MenuItem_isAvailable_idx";

-- DropIndex
DROP INDEX "MenuItem_restaurantId_idx";

-- DropIndex
DROP INDEX "Notification_createdAt_idx";

-- DropIndex
DROP INDEX "Notification_userId_idx";

-- DropIndex
DROP INDEX "Order_createdAt_idx";

-- DropIndex
DROP INDEX "Order_customerId_idx";

-- DropIndex
DROP INDEX "Queue_joinedAt_idx";

-- DropIndex
DROP INDEX "Restaurant_isActive_idx";

-- DropIndex
DROP INDEX "Restaurant_isApproved_idx";

-- DropIndex
DROP INDEX "Table_restaurantId_idx";

-- DropIndex
DROP INDEX "Table_status_idx";

-- DropIndex
DROP INDEX "WaitTimeAnalytics_restaurantId_date_idx";

-- DropIndex
DROP INDEX "WaitTimeAnalytics_restaurantId_partySize_idx";

-- AlterTable
ALTER TABLE "Table" ADD COLUMN     "notes" TEXT;

-- CreateIndex
CREATE INDEX "AiEstimationLog_tableId_idx" ON "AiEstimationLog"("tableId");

-- CreateIndex
CREATE INDEX "Booking_restaurantId_bookingDate_idx" ON "Booking"("restaurantId", "bookingDate");

-- CreateIndex
CREATE INDEX "Booking_confirmationCode_idx" ON "Booking"("confirmationCode");

-- CreateIndex
CREATE INDEX "MenuItem_restaurantId_isAvailable_idx" ON "MenuItem"("restaurantId", "isAvailable");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_relatedEntityType_relatedEntityId_idx" ON "Notification"("relatedEntityType", "relatedEntityId");

-- CreateIndex
CREATE INDEX "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "Order_orderNumber_idx" ON "Order"("orderNumber");

-- CreateIndex
CREATE INDEX "Queue_restaurantId_joinedAt_idx" ON "Queue"("restaurantId", "joinedAt" DESC);

-- CreateIndex
CREATE INDEX "Queue_tableId_idx" ON "Queue"("tableId");

-- CreateIndex
CREATE INDEX "Restaurant_isApproved_isActive_idx" ON "Restaurant"("isApproved", "isActive");

-- CreateIndex
CREATE INDEX "Restaurant_isOpen_idx" ON "Restaurant"("isOpen");

-- CreateIndex
CREATE INDEX "Table_restaurantId_status_idx" ON "Table"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "Table_currentCustomerId_idx" ON "Table"("currentCustomerId");

-- CreateIndex
CREATE INDEX "WaitTimeAnalytics_restaurantId_date_partySize_idx" ON "WaitTimeAnalytics"("restaurantId", "date", "partySize");
