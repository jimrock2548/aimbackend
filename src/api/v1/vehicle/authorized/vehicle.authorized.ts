import { Elysia, t } from "elysia";
import { PrismaClient } from "@prisma/client";
import jwt from "@elysiajs/jwt";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

export const vehicleAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
    })
  )
  .group("/api/v1/vehicle/authorized", (app) => {
    app.post(
      "/create",
      async ({ body, set, jwt, headers, request }) => {
        const { vehicleNumber, customerId } = body;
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

        const user = await prisma.user.findUnique({
          where: { id: payload.id },
        });
        if (!user) {
          set.status = 404;
          return { message: "ไม่พบผู้ใช้" };
        }

        const existingVehicle = await prisma.vehicle.findFirst({
          where: { vehicleNumber },
        });
        if (existingVehicle) {
          set.status = 400;
          return { message: "มีข้อมูลรถนี้ในระบบแล้ว" };
        }

        if (customerId) {
          const customer = await prisma.customer.findUnique({
            where: { id: customerId },
          });
          if (!customer) {
            set.status = 404;
            return { message: "ไม่พบข้อมูลลูกค้า" };
          }
        }

        await prisma.vehicle.create({
          data: {
            ...(customerId && { customer: { connect: { id: customerId } } }),
            vehicleNumber,
          },
        });

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            userId: user.id,
            actionType: "vehicleAdd",
            actionDetail: `เพิ่มรถ ${vehicleNumber} ให้ลูกค้า ${customerId} สำเร็จ`,
            ipAddress,
          },
        });

        return { message: "เพิ่มข้อมูลรถสำเร็จ" };
      },
      {
        body: t.Object({
          customerId: t.Optional(t.String()),
          vehicleNumber: t.String(),
        }),
        response: {
          200: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
          400: t.Object({ message: t.String() }),
        },
      }
    );

    app.get("/list", async ({ set, headers, jwt }) => {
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
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
      });
      if (!user) {
        set.status = 404;
        return { message: "ไม่พบผู้ใช้" };
      }
      const vehicles = await prisma.$queryRaw`
        SELECT 
    v.id,
    v."vehicleNumber",
    c.id AS "customerId",
    c."firstName",
    c."lastName",
    c.phone
FROM vehicle v
LEFT JOIN customer c ON v."customerId" = c.id
ORDER BY v."createdAt" ASC;
      `;

      return {
        message: "ดึงข้อมูลรถสำเร็จ",
        vehicles,
      };
    });

    app.post(
      "/upload",
      async ({ body, headers, set, jwt, request }) => {
        const { vehicleId, serviceType, startDate, endDate, file } = body;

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
        const user = await prisma.user.findUnique({
          where: { id: payload.id },
        });
        if (!user) {
          set.status = 404;
          return { message: "ไม่พบผู้ใช้" };
        }

        // ตรวจสอบไฟล์
        const ext = file.name?.split(".").pop()?.toLowerCase();
        if (!ext || !["jpg", "jpeg", "png", "pdf"].includes(ext)) {
          set.status = 400;
          return { message: "รองรับเฉพาะไฟล์ .jpg .jpeg .png .pdf เท่านั้น" };
        }

        const fileName = `${Date.now()}_${crypto
          .randomBytes(16)
          .toString("hex")}.${ext}`;
        const buffer = Buffer.from(await file.arrayBuffer());
        const folder = ext === "pdf" ? "storage_pdf" : "storage_imgs";

        await fs.promises.writeFile(
          path.join(process.cwd(), "storage", folder, fileName),
          buffer
        );

        const checkNewData = await prisma.service.findFirst({
          where: { vehicleId, serviceType },
        });

        if (checkNewData) {
          await prisma.service.update({
            where: { id: checkNewData.id },
            data: {
              pdfName: ext === "pdf" ? fileName : checkNewData.pdfName,
              imageName: ["jpg", "jpeg", "png"].includes(ext)
                ? fileName
                : checkNewData.imageName,
            },
          });
        } else {
          await prisma.service.create({
            data: {
              vehicleId,
              serviceType,
              startDate: new Date(startDate),
              endDate: new Date(endDate),
              pdfName: ext === "pdf" ? fileName : null,
              imageName: ["jpg", "jpeg", "png"].includes(ext) ? fileName : null,
            },
          });
        }

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            userId: user.id,
            actionType: "serviceAdd",
            actionDetail: `อัปโหลดไฟล์ ${fileName} สำหรับ vehicleId ${vehicleId} และ serviceType ${serviceType} สำเร็จ`,
            ipAddress,
          },
        });

        return { message: "อัปโหลดไฟล์สำเร็จ", fileName };
      },
      {
        body: t.Object({
          vehicleId: t.String(),
          serviceType: t.Enum({
            vehicleTax: "vehicleTax",
            C_M_I: "C_M_I",
            carInsurance: "carInsurance",
          }),
          startDate: t.String(),
          endDate: t.String(),
          file: t.File(),
        }),
        response: {
          200: t.Object({ message: t.String(), fileName: t.String() }),
          400: t.Object({ message: t.String() }),
        },
      }
    );

    app.get("/getSingleVehicle", async ({ query, set, headers, jwt }) => {
      const { vehicleId } = query;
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
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
      });
      if (!user) {
        set.status = 404;
        return { message: "ไม่พบผู้ใช้" };
      }
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: vehicleId },
        include: {
          customer: true,
          services: true,
        },
      });
      if (!vehicle) {
        set.status = 404;
        return { message: "ไม่พบข้อมูลรถ" };
      }
      return {
        message: "ดึงข้อมูลรถสำเร็จ",
        data: vehicle,
      };
    });
    return app;
  });
