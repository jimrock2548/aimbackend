import { service } from "./../../../../../node_modules/.prisma/client/index.d";
import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const configsiteAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
    })
  )
  .group("/api/v1/configsite/authorized", (app) => {
    app.get("/settings", async ({ jwt, set, headers }) => {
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
      const payload = await jwt?.verify(token);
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
      const settings = await prisma.configSite.findMany({
        where: { key: "LineToken" },
      });

      const service = await prisma.service.findMany({
        where: { lineNotificationsSent: false },
        select: {
          id: true,
          vehicleId: true,
          serviceType: true,
          endDate: true,
          vehicle: {
            select: {
              id: true,
              customerId: true,
              vehicleNumber: true,
            },
          },
        },
      });
      return {
        message: "ดึงข้อมูลสำเร็จ",
        data: {
          settings,
          service,
        },
      };
    });

    app.patch(
      "/editLineToken",
      async ({ body, jwt, set, headers }) => {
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
        const payload = await jwt?.verify(token);
        if (!payload || !payload.id || typeof payload.id !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        if (!payload.branchId || typeof payload.branchId !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        await prisma.configSite.update({
          where: { key: "LineToken" },
          data: { value: body.value },
        });
        return {
          message: "อัปเดตสำเร็จ",
        };
      },
      {
        body: t.Object({
          value: t.String(),
        }),
      }
    );

    app.post(
      "/sendNotification",
      async ({ set, headers, body }) => {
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
        const lineToken = await prisma.configSite.findUnique({
          where: { key: "LineToken" },
        });

        const lineUid = await prisma.customer.findUnique({
          where: { id: body.customerId },
          select: { lineUserId: true },
        });

        const serviceTypeMap: Record<string, string> = {
          vehicleTax: "ภาษีรถยนต์",
          C_M_I: "ซ่อมบำรุง",
          carInsurance: "ประกันรถยนต์",
        };

        await fetch("https://api.line.me/v2/bot/message/push", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${lineToken?.value}`,
          },
          body: JSON.stringify({
            to: { lineUserId: lineUid?.lineUserId },
            messages: [
              {
                type: "text",
                text: `ทะเบียนรถ: ${body.vehicleNumber} บริการ${
                  serviceTypeMap[body.serviceType] || "ไม่ทราบประเภทบริการ"
                }ครบกำหนดในวันที่: ${new Date(body.endDate).toLocaleDateString(
                  "th-TH"
                )} แล้วค่ะ`,
              },
            ],
          }),
        });
        await prisma.service.updateMany({
          where: { id: body.serviceId },
          data: { lineNotificationsSent: true },
        });
        return { message: "ส่งสำเร็จ" };
      },
      {
        body: t.Object({
          customerId: t.String(),
          vehicleNumber: t.String(),
          serviceType: t.String(),
          endDate: t.String(),
          serviceId: t.String(),
        }),
      }
    );

    return app;
  });
