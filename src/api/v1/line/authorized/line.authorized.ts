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

        for (const event of events) {
          const userId = event.source?.userId;
          const type = event.type;
          const text = event.message?.text; // 👈 ดึงข้อความจากผู้ใช้

          console.log("LINE event type:", type);
          console.log("LINE userId:", userId);
          console.log("User message:", text);

          // เก็บข้อมูลทั้งหมดลง DB (optional)
          await prisma.lineWebhookEvent.create({
            data: {
              json: body,
            },
          });
        }

        // ต้องส่ง response 200 OK กลับไปให้ LINE เสมอ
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
              timestamp: t.Number(),
              mode: t.Optional(t.String()),
              webhookEventId: t.Optional(t.String()),
              deliveryContext: t.Optional(
                t.Object({ isRedelivery: t.Boolean() })
              ),
              type: t.String(),
              replyToken: t.Optional(t.String()),
              source: t.Object({
                userId: t.String(),
                type: t.String(),
              }),
            })
          ),
        }),
      }
    );
    return app;
  }
);
