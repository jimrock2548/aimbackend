-- AlterTable
ALTER TABLE "public"."vehicle" ADD COLUMN     "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP;

-- DropEnum
DROP TYPE "public"."gender";
