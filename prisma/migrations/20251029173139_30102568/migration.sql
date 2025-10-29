-- AlterTable
ALTER TABLE "public"."customer" ADD COLUMN     "isDelete" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "public"."vehicle" ADD COLUMN     "isDelete" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "public"."lineWebhookEvent" (
    "id" TEXT NOT NULL,
    "json" JSONB,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lineWebhookEvent_pkey" PRIMARY KEY ("id")
);
