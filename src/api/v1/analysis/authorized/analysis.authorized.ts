import jwt from "@elysiajs/jwt";
import { PrismaClient } from "@prisma/client";
import { Elysia, t } from "elysia";

const prisma = new PrismaClient();

export const analysisAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
    })
  )
  .group("/api/v1/analysis/authorized", (app) => {
    app.get("/summary", async ({ jwt, set, headers }) => {
      const auth = headers.authorization;
      if (!auth) {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const token = auth.split(" ")[1];
      const blacklisted = await prisma.blackListJWT.findUnique({
        where: { token },
      });
      if (blacklisted) {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const payload = await jwt.verify(token);
      if (!payload || !payload.id || typeof payload.id !== "string") {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      if (!payload.branchId || typeof payload.branchId !== "string") {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
      });
      if (!user) {
        set.status = 404;
        return { message: "ไม่พบผู้ใช้" };
      }
      const [customerCount, vehicleCount, expvehicleCount, expvehicleInfo] =
        await Promise.all([
          prisma.customer.count({
            where: { branchId: payload.branchId },
          }),
          prisma.vehicle.count({
            where: { customer: { branchId: payload.branchId } },
          }),
          prisma.$queryRaw<{ serviceCount: bigint }[]>`
        SELECT COUNT(*) AS "serviceCount"
        FROM service s
        JOIN vehicle v ON v.id = s."vehicleId"
        JOIN customer c ON c.id = v."customerId"
        WHERE s."endDate" IS NOT NULL
          AND s."endDate" > NOW()
          AND s."endDate" <= NOW() + INTERVAL '30 days'
          `,
          prisma.$queryRaw`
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
          AND s."endDate" > NOW()
          AND s."endDate" <= NOW() + INTERVAL '30 days'
        ORDER BY s."endDate" ASC;
          `,
        ]);

      return {
        message: "ข้อมูลการวิเคราะห์",
        data: {
          customerCount,
          vehicleCount,
          expvehicleCount: Number(expvehicleCount[0]?.serviceCount || 0),
          expvehicleInfo,
        },
      };
    });

    app.get("/getlog", async ({ jwt, set, headers }) => {
      const auth = headers.authorization;
      if (!auth) {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const token = auth.split(" ")[1];
      const blacklisted = await prisma.blackListJWT.findUnique({
        where: { token },
      });
      if (blacklisted) {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const payload = await jwt.verify(token);
      if (!payload || !payload.id || typeof payload.id !== "string") {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      if (!payload.branchId || typeof payload.branchId !== "string") {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
      });
      if (!user) {
        set.status = 404;
        return { message: "ไม่พบผู้ใช้" };
      }
      const logs = await prisma.log.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: {
          user: {
            select: {
              name: true,
            },
          },
        },
      });
      return {
        message: "ดึงข้อมูลสำเร็จ",
        data: logs,
      };
    });

    app.get(
      "/totalGraph",
      async ({ set, jwt, headers }) => {
        const auth = headers.authorization;
        if (!auth) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        const token = auth.split(" ")[1];
        const blacklisted = await prisma.blackListJWT.findUnique({
          where: { token },
        });
        if (blacklisted) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        const payload = await jwt.verify(token);
        if (!payload || !payload.id || typeof payload.id !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        if (!payload.branchId || typeof payload.branchId !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        try {
          const analytics = await prisma.analytics.findMany({
            where: {
              branchId: payload.branchId,
            },
            orderBy: [{ year: "desc" }, { month: "asc" }],
          });

          const monthNames = [
            "January",
            "February",
            "March",
            "April",
            "May",
            "June",
            "July",
            "August",
            "September",
            "October",
            "November",
            "December",
          ];

          const groupedData: Record<
            string,
            { month: string; totalCustomers: number; totalServices: number }[]
          > = {};

          for (const item of analytics) {
            if (!item.year) continue;
            const year = item.year.toString();

            if (!groupedData[year]) {
              groupedData[year] = monthNames.map((month) => ({
                month,
                totalCustomers: 0,
                totalServices: 0,
              }));
            }

            const monthIndex = (item.month ?? 1) - 1;
            groupedData[year][monthIndex] = {
              month: monthNames[monthIndex],
              totalCustomers: item.totalCustomers ?? 0,
              totalServices: item.totalServices ?? 0,
            };
          }

          return {
            message: "ดึงข้อมูลสำเร็จ",
            data: groupedData,
          };
        } catch (error) {
          console.error("❌ Export analytics error:", error);
          set.status = 500;
          return { message: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" };
        }
      },
      {
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Record(
              t.String(),
              t.Array(
                t.Object({
                  month: t.String(),
                  totalCustomers: t.Number(),
                  totalServices: t.Number(),
                })
              )
            ),
          }),
          500: t.Object({ message: t.String() }),
        },
      }
    );

    return app;
  });
