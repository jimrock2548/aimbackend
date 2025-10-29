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

        events.forEach((event: any) => {
          const userId = event.source?.userId;
          const type = event.type;

          console.log("LINE event type:", type);
          console.log("LINE userId:", userId);
        });

        await prisma.lineWebhookEvent.create({
          data: {
            json: body,
          },
        });

        return "OK";
      },
      {
        body: t.Object({
          events: t.Array(
            t.Object({
              message: t
                .Object({
                  id: t.String(),
                  type: t.String(),
                  text: t.String().Optional(),
                })
                .Optional(),
              timestamp: t.Number(),
              mode: t.String().Optional(),
              webhookEventId: t.String().Optional(),
              deliveryContext: t
                .Object({ isRedelivery: t.Boolean() })
                .Optional(),
              type: t.String(),
              replyToken: t.String(),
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
