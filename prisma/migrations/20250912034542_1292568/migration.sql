-- CreateEnum
CREATE TYPE "public"."userRole" AS ENUM ('owner', 'admin', 'user');

-- CreateEnum
CREATE TYPE "public"."notificationStatus" AS ENUM ('pending', 'sent');

-- CreateEnum
CREATE TYPE "public"."actionType" AS ENUM ('login', 'logout', 'addCustomer', 'editCustomer', 'deleteCustomer', 'addVehicle', 'editVehicle', 'deleteVehicle', 'addService', 'editService', 'deleteService', 'downloadFile', 'sendNotification');

-- CreateEnum
CREATE TYPE "public"."gender" AS ENUM ('male', 'female', 'notSpecified');

-- CreateTable
CREATE TABLE "public"."branch" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "address" TEXT,
    "phone" TEXT,

    CONSTRAINT "branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."user" (
    "id" TEXT NOT NULL,
    "branchId" TEXT,
    "email" TEXT,
    "password" TEXT,
    "name" TEXT,
    "role" "public"."userRole",
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."blackListJWT" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blackListJWT_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."customer" (
    "id" TEXT NOT NULL,
    "branchId" TEXT,
    "customerType" TEXT,
    "idCardOrTax" TEXT,
    "key" TEXT,
    "gender" "public"."gender",
    "prefix" TEXT,
    "firstName" TEXT,
    "lastName" TEXT,
    "phone" TEXT,
    "addressNo" TEXT,
    "moo" TEXT,
    "building" TEXT,
    "soi" TEXT,
    "road" TEXT,
    "province" TEXT,
    "district" TEXT,
    "subDistrict" TEXT,
    "postalCode" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."vehicle" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "vehicleGroup" TEXT,
    "color" TEXT,
    "vehicleType" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "cc" INTEGER,
    "seatCount" INTEGER,
    "weight" INTEGER,
    "licensePlate" TEXT,
    "licenseProvince" TEXT,
    "year" INTEGER,
    "chassisNo" TEXT,
    "engineNo" TEXT,
    "key" TEXT,

    CONSTRAINT "vehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."service" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT,
    "serviceType" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "pdfFilePath" TEXT,
    "imageFilePath" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."notification" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT,
    "notifyDate" TIMESTAMP(3),
    "status" "public"."notificationStatus",
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."analytics" (
    "id" TEXT NOT NULL,
    "branchId" TEXT,
    "month" INTEGER,
    "year" INTEGER,
    "totalCustomers" INTEGER,
    "totalServices" INTEGER,

    CONSTRAINT "analytics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."log" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "actionType" "public"."actionType",
    "actionDetail" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "blackListJWT_token_key" ON "public"."blackListJWT"("token");

-- AddForeignKey
ALTER TABLE "public"."user" ADD CONSTRAINT "user_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."customer" ADD CONSTRAINT "customer_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."vehicle" ADD CONSTRAINT "vehicle_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "public"."customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."service" ADD CONSTRAINT "service_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "public"."vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."notification" ADD CONSTRAINT "notification_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "public"."service"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."analytics" ADD CONSTRAINT "analytics_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."log" ADD CONSTRAINT "log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
