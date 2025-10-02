/*
  Warnings:

  - The values [login,logout,addCustomer,editCustomer,deleteCustomer,addVehicle,editVehicle,deleteVehicle,addService,editService,deleteService,downloadFile,sendNotification] on the enum `actionType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "public"."actionType_new" AS ENUM ('userLogin', 'userLogout', 'userRegister', 'customerAdd', 'customerEdit', 'customerDelete', 'vehicleAdd', 'vehicleEdit', 'vehicleDelete', 'serviceAdd', 'serviceEdit', 'serviceDelete', 'fileDownload', 'notificationSend');
ALTER TABLE "public"."log" ALTER COLUMN "actionType" TYPE "public"."actionType_new" USING ("actionType"::text::"public"."actionType_new");
ALTER TYPE "public"."actionType" RENAME TO "actionType_old";
ALTER TYPE "public"."actionType_new" RENAME TO "actionType";
DROP TYPE "public"."actionType_old";
COMMIT;
