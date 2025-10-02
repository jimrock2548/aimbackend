import { PrismaClient } from "@prisma/client";
import { Elysia } from "elysia";

const prisma = new PrismaClient();
export const inclassGuest = new Elysia().group(
  "/api/v1/inclass/guest",
  (app) => {
    app.get("/1", async () => {
      const data = await prisma.$queryRaw`
    SELECT 
      c.id AS "customerId",
      c."firstName",
      c."lastName",
      c.phone,
      COUNT(DISTINCT v.id) AS "vehicleCount",
      COUNT(DISTINCT s.id) AS "serviceCount"
    FROM customer c
    LEFT JOIN vehicle v ON v."customerId" = c.id
    LEFT JOIN service s ON s."vehicleId" = v.id
    WHERE c."branchId" = '7d06686c-e293-4a57-a7af-51ddb3591e8e'
    GROUP BY c.id, c."firstName", c."lastName", c.phone
    ORDER BY "serviceCount" DESC;
  `;

      const formattedData = data.map((row: any) => ({
        ...row,
        vehicleCount: Number(row.vehicleCount),
        serviceCount: Number(row.serviceCount),
      }));

      return { message: "ดึงข้อมูลสำเร็จ", data: formattedData };
    });

    app.get("/2", async () => {
      const data = await prisma.$queryRaw`
        SELECT 
    s.id AS "serviceId",
    s."serviceType",
    s."endDate",
    v."vehicleNumber",
    c."firstName" || ' ' || c."lastName" AS "customerName",
    c.phone
FROM service s
JOIN vehicle v ON v.id = s."vehicleId"
JOIN customer c ON c.id = v."customerId"
WHERE s."endDate" IS NOT NULL
  AND s."endDate" <= NOW() + INTERVAL '30 days'
ORDER BY s."endDate" ASC;
      `;

      return { message: "ดึงข้อมูลสำเร็จ", data: data };
    });

    app.get("/3", async () => {
      const data = await prisma.$queryRaw`
    SELECT 
      b.id AS "branchId",
      b.name AS "branchName",
      EXTRACT(MONTH FROM s."createdAt") AS month,
      EXTRACT(YEAR FROM s."createdAt") AS year,
      COUNT(DISTINCT c.id) AS "totalCustomers",
      COUNT(s.id) AS "totalServices"
    FROM branch b
    LEFT JOIN customer c ON c."branchId" = b.id
    LEFT JOIN vehicle v ON v."customerId" = c.id
    LEFT JOIN service s ON s."vehicleId" = v.id
    GROUP BY b.id, b.name, year, month
    ORDER BY year DESC, month DESC;
  `;

      const formattedData = data.map((row: any) => ({
        ...row,
        totalCustomers: Number(row.totalCustomers),
        totalServices: Number(row.totalServices),
        month: Number(row.month),
        year: Number(row.year),
      }));

      return { message: "ดึงข้อมูลสำเร็จ", data: formattedData };
    });

    app.get("/4", async () => {
      const data = await prisma.$queryRaw`
      SELECT 
    l.id AS "logId",
    l."actionType",
    l."actionDetail",
    l."ipAddress",
    l."createdAt",
    u.name AS "userName",
    u.email,
    b.name AS "branchName"
FROM log l
LEFT JOIN "user" u ON u.id = l."userId"
LEFT JOIN branch b ON b.id = u."branchId"
ORDER BY l."createdAt" DESC
LIMIT 50;
      `;

      return { message: "ดึงข้อมูลสำเร็จ", data: data };
    });

    app.get("/5", async () => {
      const data = await prisma.$queryRaw`
      SELECT 
    c.id AS "customerId",
    c."firstName",
    c."lastName",
    c.phone,
    v."vehicleNumber"
FROM customer c
JOIN vehicle v ON v."customerId" = c.id
LEFT JOIN service s ON s."vehicleId" = v.id
    AND s."endDate" >= NOW()
WHERE s.id IS NULL;
      `;

      return { message: "ดึงข้อมูลสำเร็จ", data: data };
    });

    return app;
  }
);
