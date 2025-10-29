import { PrismaClient } from "@prisma/client";
import { Elysia, t } from "elysia";

const prisma = new PrismaClient();

export const lineAuthorized = new Elysia().group(
  "/api/v1/line/authorized",
  (app) => {
    app.post(
      "/webhook",
      async ({ body }) => {
        const events = body?.events || [];
        console.log("Received LINE webhook events:", events);

        for (const event of events) {
          const text = event.message?.text?.trim();

          if (!text) continue;

          if (text.startsWith("ลงชื่อทะเบียน")) {
            const plate = text.replace(/^ลงชื่อทะเบียน\s*/i, "").trim();

            console.log("ดักทะเบียนได้:", plate);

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
    return app;
  }
);
