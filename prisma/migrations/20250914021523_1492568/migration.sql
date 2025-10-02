/*
  Warnings:

  - You are about to drop the column `addressNo` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `building` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `customerType` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `district` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `gender` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `key` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `moo` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `postalCode` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `prefix` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `province` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `road` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `soi` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `subDistrict` on the `customer` table. All the data in the column will be lost.
  - You are about to drop the column `imageFilePath` on the `service` table. All the data in the column will be lost.
  - You are about to drop the column `pdfFilePath` on the `service` table. All the data in the column will be lost.
  - The `serviceType` column on the `service` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `brand` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `cc` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `chassisNo` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `color` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `engineNo` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `licensePlate` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `licenseProvince` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `model` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `seatCount` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `vehicleGroup` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `vehicleType` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `weight` on the `vehicle` table. All the data in the column will be lost.
  - You are about to drop the column `year` on the `vehicle` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[vehicleNumber]` on the table `vehicle` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "public"."serviceType" AS ENUM ('vehicleTax', 'C_M_I', 'carInsurance');

-- AlterTable
ALTER TABLE "public"."customer" DROP COLUMN "addressNo",
DROP COLUMN "building",
DROP COLUMN "customerType",
DROP COLUMN "district",
DROP COLUMN "gender",
DROP COLUMN "key",
DROP COLUMN "moo",
DROP COLUMN "postalCode",
DROP COLUMN "prefix",
DROP COLUMN "province",
DROP COLUMN "road",
DROP COLUMN "soi",
DROP COLUMN "subDistrict";

-- AlterTable
ALTER TABLE "public"."service" DROP COLUMN "imageFilePath",
DROP COLUMN "pdfFilePath",
ADD COLUMN     "imageName" TEXT,
ADD COLUMN     "pdfName" TEXT,
DROP COLUMN "serviceType",
ADD COLUMN     "serviceType" "public"."serviceType";

-- AlterTable
ALTER TABLE "public"."vehicle" DROP COLUMN "brand",
DROP COLUMN "cc",
DROP COLUMN "chassisNo",
DROP COLUMN "color",
DROP COLUMN "engineNo",
DROP COLUMN "licensePlate",
DROP COLUMN "licenseProvince",
DROP COLUMN "model",
DROP COLUMN "seatCount",
DROP COLUMN "vehicleGroup",
DROP COLUMN "vehicleType",
DROP COLUMN "weight",
DROP COLUMN "year";

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_vehicleNumber_key" ON "public"."vehicle"("vehicleNumber");
