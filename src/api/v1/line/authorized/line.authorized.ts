import { PrismaClient } from "@prisma/client";
import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";

const prisma = new PrismaClient();

export const lineAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
      exp: "180s",
    })
  )
  .group("/api/v1/line/authorized", (app) => {
    app.post(
      "/webhook",
      async ({ body }) => {
        const events = body?.events || [];

        for (const event of events) {
          const text = event.message?.text?.trim();

          if (!text) continue;

          if (text.startsWith("ลงชื่อทะเบียน")) {
            const plate = text.replace(/^ลงชื่อทะเบียน\s*/i, "").trim();

            const vehicle = await prisma.vehicle.findFirst({
              where: { vehicleNumber: plate },
              select: { customerId: true },
            });

            if (!vehicle) {
              return "OK";
            }

            const lineToken = await prisma.configSite.findUnique({
              where: { key: "LineToken" },
            });

            const customerId = vehicle?.customerId;

            await prisma.customer.update({
              where: { id: customerId ?? undefined },
              data: { lineUserId: event.source.userId },
            });
            await fetch("https://api.line.me/v2/bot/message/reply", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${lineToken?.value}`,
              },
              body: JSON.stringify({
                replyToken: event.replyToken,
                messages: [
                  { type: "text", text: `ทะเบียนของคุณคือ: ${plate}` },
                ],
              }),
            });
          }
        }
        return "OK";
      },
      {
        body: t.Object({
          events: t.Array(
            t.Object({
              message: t.Optional(
                t.Object({
                  id: t.String(),
                  type: t.String(),
                  text: t.Optional(t.String()),
                })
              ),
              type: t.String(),
              source: t.Object({
                userId: t.String(),
                type: t.String(),
              }),
              replyToken: t.Optional(t.String()),
            })
          ),
        }),
      }
    );

    app.post(
      "/sendNotification",
      async ({ jwt, set, headers, body }) => {
        const auth = headers.authorization;
        if (!auth) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        const token = auth.split(" ")[1];
        const payload = await jwt?.verify(token);
        const blacklisted = await prisma.blackListJWT.findUnique({
          where: { token },
        });
        if (blacklisted) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        if (!payload || !payload.id || typeof payload.id !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }
        if (!payload.branchId || typeof payload.branchId !== "string") {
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

        if (!lineUid?.lineUserId) {
          set.status = 400;
          return { message: "ลูกค้าไม่มี Line User ID" };
        }

        const serviceTypeMap: Record<string, string> = {
          vehicleTax: "ภาษีรถยนต์",
          C_M_I: "พรบ.",
          carInsurance: "ประกันรถยนต์",
        };

        const response = await fetch(
          "https://api.line.me/v2/bot/message/push",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${lineToken?.value}`,
            },
            body: JSON.stringify({
              to: lineUid?.lineUserId,
              messages: [
                {
                  type: "text",
                  text: `ทะเบียนรถ: ${body.vehicleNumber} บริการ${
                    serviceTypeMap[body.serviceType] || "ไม่ทราบประเภทบริการ"
                  }ครบกำหนดในวันที่: ${new Date(
                    body.endDate
                  ).toLocaleDateString("th-TH")} แล้วค่ะ`,
                },
              ],
            }),
          }
        );
        if (!response.ok) {
          const error = await response.json();
          console.error("Error sending LINE notification:", error);
          set.status = 500;
          return { message: "ส่งไม่สำเร็จ" };
        }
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
