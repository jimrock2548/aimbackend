/*
  Warnings:

  - You are about to drop the `lineWebhookEvent` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[lineUserId]` on the table `customer` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "public"."customer" ADD COLUMN     "lineUserId" TEXT;

-- AlterTable
ALTER TABLE "public"."service" ADD COLUMN     "lineNotificationsSent" BOOLEAN DEFAULT false;

-- DropTable
DROP TABLE "public"."lineWebhookEvent";

-- CreateTable
CREATE TABLE "public"."configSite" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configSite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "configSite_key_key" ON "public"."configSite"("key");

-- CreateIndex
CREATE UNIQUE INDEX "customer_lineUserId_key" ON "public"."customer"("lineUserId");
