import { PrismaClient, Prisma } from "@prisma/client";
import { Elysia, t } from "elysia";

const prisma = new PrismaClient();
export const vehicleGuest = new Elysia().group(
  "/api/v1/vehicle/guest",
  (app) => {
    app.get(
      "/search",
      async ({ query, set }) => {
        const keyword = query.keyword?.trim() ?? "";

        const vehicles = await prisma.vehicle.findMany({
          where: {
            vehicleNumber: {
              equals: keyword,
              mode: "insensitive",
            },
          },
          select: {
            vehicleNumber: true,
            services: {
              select: {
                serviceType: true,
                startDate: true,
                endDate: true,
              },
            },
          },
        });
        if (vehicles.length === 0) {
          set.status = 404;
          return {
            message: "ไม่พบรถที่ตรงกับคำค้น",
          };
        }

        return {
          message: "ค้นหารถสำเร็จ",
          data: vehicles.map((vehicle) => ({
            ...vehicle,
            services: vehicle.services.map((service) => ({
              ...service,
              startDate:
                service.startDate instanceof Date
                  ? service.startDate.toISOString().split("T")[0]
                  : service.startDate,
              endDate:
                service.endDate instanceof Date
                  ? service.endDate.toISOString().split("T")[0]
                  : service.endDate,
            })),
          })),
        };
      },
      {
        query: t.Object({
          keyword: t.String(),
        }),
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Array(
              t.Object({
                vehicleNumber: t.String(),
                services: t.Array(
                  t.Object({
                    serviceType: t.String(),
                    startDate: t.String(),
                    endDate: t.String(),
                  })
                ),
              })
            ),
          }),
          404: t.Object({
            message: t.String(),
          }),
        },
      }
    );
    return app;
  }
);
