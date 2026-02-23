/*
  Warnings:

  - You are about to drop the `AiEstimationLogs` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "AiEstimationLogs" DROP CONSTRAINT "AiEstimationLogs_queueEntryId_fkey";

-- DropForeignKey
ALTER TABLE "AiEstimationLogs" DROP CONSTRAINT "AiEstimationLogs_restaurantId_fkey";

-- DropForeignKey
ALTER TABLE "AiEstimationLogs" DROP CONSTRAINT "AiEstimationLogs_tableId_fkey";

-- DropIndex
DROP INDEX "Order_restaurantId_idx";

-- DropIndex
DROP INDEX "Order_status_idx";

-- DropIndex
DROP INDEX "Queue_customerId_idx";

-- DropIndex
DROP INDEX "Queue_queuePosition_idx";

-- DropIndex
DROP INDEX "Queue_restaurantId_idx";

-- DropIndex
DROP INDEX "Queue_status_idx";

-- AlterTable
ALTER TABLE "Queue" ADD COLUMN     "erlang_c_estimate_mins" INTEGER,
ADD COLUMN     "has_accessibility_needs" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_vip" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "join_channel" TEXT;

-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "ml_last_trained_at" TIMESTAMP(3),
ADD COLUMN     "ml_model_data" JSONB;

-- DropTable
DROP TABLE "AiEstimationLogs";

-- CreateTable
CREATE TABLE "AiEstimationLog" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "queueEntryId" TEXT,
    "tableId" TEXT,
    "predictedWaitMins" INTEGER,
    "actualWaitMins" INTEGER,
    "errorMinutes" INTEGER,
    "accuracyPercent" DOUBLE PRECISION,
    "predictionMethod" TEXT,
    "confidence" TEXT,
    "contextSnapshot" JSONB,
    "aiResponseRaw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiEstimationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkipEvent" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "skippedQueueEntryId" TEXT NOT NULL,
    "allocatedQueueEntryId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "fairnessScore" INTEGER NOT NULL,
    "managerApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkipEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestaurantAnalyticsSnapshot" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "snapshotHour" TIMESTAMP(3) NOT NULL,
    "avgWaitMins" DOUBLE PRECISION NOT NULL,
    "avgAiAccuracy" DOUBLE PRECISION NOT NULL,
    "totalQueueJoins" INTEGER NOT NULL,
    "totalSeated" INTEGER NOT NULL,
    "totalNoShows" INTEGER NOT NULL,
    "peakQueueLen" INTEGER NOT NULL,
    "aiPredictCount" INTEGER NOT NULL,
    "erlangPredictCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RestaurantAnalyticsSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiEstimationLog_restaurantId_createdAt_idx" ON "AiEstimationLog"("restaurantId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AiEstimationLog_queueEntryId_idx" ON "AiEstimationLog"("queueEntryId");

-- CreateIndex
CREATE INDEX "SkipEvent_restaurantId_createdAt_idx" ON "SkipEvent"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "RestaurantAnalyticsSnapshot_restaurantId_snapshotHour_idx" ON "RestaurantAnalyticsSnapshot"("restaurantId", "snapshotHour");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantAnalyticsSnapshot_restaurantId_snapshotHour_key" ON "RestaurantAnalyticsSnapshot"("restaurantId", "snapshotHour");

-- CreateIndex
CREATE INDEX "Order_restaurantId_status_kitchenSentAt_idx" ON "Order"("restaurantId", "status", "kitchenSentAt");

-- CreateIndex
CREATE INDEX "Queue_restaurantId_status_queuePosition_idx" ON "Queue"("restaurantId", "status", "queuePosition");

-- CreateIndex
CREATE INDEX "Queue_customerId_joinedAt_idx" ON "Queue"("customerId", "joinedAt");

-- AddForeignKey
ALTER TABLE "AiEstimationLog" ADD CONSTRAINT "AiEstimationLog_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiEstimationLog" ADD CONSTRAINT "AiEstimationLog_queueEntryId_fkey" FOREIGN KEY ("queueEntryId") REFERENCES "Queue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiEstimationLog" ADD CONSTRAINT "AiEstimationLog_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkipEvent" ADD CONSTRAINT "SkipEvent_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkipEvent" ADD CONSTRAINT "SkipEvent_skippedQueueEntryId_fkey" FOREIGN KEY ("skippedQueueEntryId") REFERENCES "Queue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkipEvent" ADD CONSTRAINT "SkipEvent_allocatedQueueEntryId_fkey" FOREIGN KEY ("allocatedQueueEntryId") REFERENCES "Queue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkipEvent" ADD CONSTRAINT "SkipEvent_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantAnalyticsSnapshot" ADD CONSTRAINT "RestaurantAnalyticsSnapshot_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
