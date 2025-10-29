import { Elysia, t } from "elysia";
import { Prisma, PrismaClient } from "@prisma/client";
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

    app.get("/list", async ({ query, set, headers, jwt }) => {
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

      const branchId = payload.branchId;
      const limit = Number(query.limit) || 10;
      const cursor = query.cursor ? String(query.cursor) : undefined;

      const vehicles = await prisma.$queryRaw<
        {
          vehicleId: string;
          vehicleNumber: string;
          customerId: string | null;
          firstName: string | null;
          lastName: string | null;
          phone: string | null;
        }[]
      >(
        Prisma.sql`
    SELECT 
      v.id AS "vehicleId",
      v."vehicleNumber",
      c.id AS "customerId",
      c."firstName",
      c."lastName",
      c.phone
    FROM vehicle v
    LEFT JOIN customer c ON v."customerId" = c.id
    ${cursor ? Prisma.sql`WHERE v.id > ${cursor}` : Prisma.empty}
    ORDER BY v.id ASC
    LIMIT ${limit};
  `
      );
      const totalCount = await prisma.vehicle.count({
        where: { customer: { branchId: String(branchId) } },
      });
      const nextCursor =
        vehicles.length > 0 ? vehicles[vehicles.length - 1].vehicleId : null;

      return {
        message: "ดึงข้อมูลรถสำเร็จ",
        data: vehicles,
        nextCursor,
        totalCount,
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

        const ext = file.name?.split(".").pop()?.toLowerCase();
        if (!ext || !["jpg", "jpeg", "png", "pdf"].includes(ext)) {
          set.status = 400;
          return { message: "รองรับเฉพาะไฟล์ .jpg .jpeg .png .pdf เท่านั้น" };
        }

        const folder = ext === "pdf" ? "storage_pdf" : "storage_imgs";
        const buffer = Buffer.from(await file.arrayBuffer());

        const checkExisting = await prisma.service.findFirst({
          where: { vehicleId, serviceType },
        });

        if (checkExisting) {
          try {
            if (ext === "pdf" && checkExisting.pdfName) {
              const oldPath = path.join(
                process.cwd(),
                "storage",
                "storage_pdf",
                checkExisting.pdfName
              );
              if (fs.existsSync(oldPath)) {
                await fs.promises.unlink(oldPath);
              }
            } else if (
              ["jpg", "jpeg", "png"].includes(ext) &&
              checkExisting.imageName
            ) {
              const oldPath = path.join(
                process.cwd(),
                "storage",
                "storage_imgs",
                checkExisting.imageName
              );
              if (fs.existsSync(oldPath)) {
                await fs.promises.unlink(oldPath);
              }
            }
          } catch (error) {
            console.error("ลบไฟล์เก่าไม่สำเร็จ:", error);
          }
        }

        const fileName = `${Date.now()}_${crypto
          .randomBytes(16)
          .toString("hex")}.${ext}`;

        await fs.promises.writeFile(
          path.join(process.cwd(), "storage", folder, fileName),
          buffer
        );

        if (checkExisting) {
          await prisma.service.update({
            where: { id: checkExisting.id },
            data: {
              pdfName: ext === "pdf" ? fileName : checkExisting.pdfName,
              imageName: ["jpg", "jpeg", "png"].includes(ext)
                ? fileName
                : checkExisting.imageName,
              startDate: new Date(startDate),
              endDate: new Date(endDate),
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

          const currentDate = new Date();
          const month = currentDate.getMonth() + 1;
          const year = currentDate.getFullYear() + 543;

          if (!payload.branchId || typeof payload.branchId !== "string") {
            set.status = 401;
            return { message: "โทเค็นไม่ถูกต้อง" };
          }

          const existingAnalytics = await prisma.analytics.findFirst({
            where: {
              branchId: payload.branchId,
              month,
              year,
            },
          });

          if (existingAnalytics) {
            await prisma.analytics.update({
              where: { id: existingAnalytics.id },
              data: {
                totalServices: (existingAnalytics.totalServices ?? 0) + 1,
              },
            });
          } else {
            await prisma.analytics.create({
              data: {
                branchId: payload.branchId,
                month,
                year,
                totalCustomers: 0,
                totalServices: 1,
              },
            });
          }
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
          file: t.File({ maxSize: 50 * 1024 * 1024 }),
        }),
        cors: {
          origin: "https://preview.kivotos.sh",
          credentials: true,
        },
        response: {
          200: t.Object({ message: t.String(), fileName: t.String() }),
          400: t.Object({ message: t.String() }),
        },
      }
    );

    app.get(
      "/search",
      async ({ query, set, headers, jwt }) => {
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

        const keyword = query.keyword?.trim() ?? "";

        if (!keyword) {
          const recentVehicles = await prisma.$queryRaw<
            {
              vehicleId: string;
              vehicleNumber: string;
              customerId: string | null;
              firstName: string | null;
              lastName: string | null;
              phone: string | null;
            }[]
          >(Prisma.sql`
        SELECT 
          v.id AS "vehicleId",
          v."vehicleNumber",
          c.id AS "customerId",
          c."firstName",
          c."lastName",
          c.phone
        FROM vehicle v
        LEFT JOIN customer c ON v."customerId" = c.id
        ORDER BY v."createdAt" DESC
        LIMIT 20;
      `);

          return { message: "โหลดรถล่าสุด", data: recentVehicles };
        }

        const vehicles = await prisma.$queryRaw<
          {
            vehicleId: string;
            vehicleNumber: string;
            customerId: string | null;
            firstName: string | null;
            lastName: string | null;
            phone: string | null;
          }[]
        >(Prisma.sql`
      SELECT 
        v.id AS "vehicleId",
        v."vehicleNumber",
        c.id AS "customerId",
        c."firstName",
        c."lastName",
        c.phone
      FROM vehicle v
      LEFT JOIN customer c ON v."customerId" = c.id
      WHERE v."vehicleNumber" ILIKE ${`%${keyword}%`}
      ORDER BY v."vehicleNumber" ASC
      LIMIT 50;
    `);

        return {
          message: vehicles.length ? "ค้นหารถสำเร็จ" : "ไม่พบรถที่ตรงกับคำค้น",
          data: vehicles,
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
                vehicleId: t.String(),
                vehicleNumber: t.String(),
                customerId: t.String(),
                firstName: t.String(),
                lastName: t.String(),
                phone: t.String(),
              })
            ),
          }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

    app.get("/getmore", async ({ query, set, headers, jwt }) => {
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

    app.delete(
      "/delete",
      async ({ query, set, headers, jwt, request }) => {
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

        const vehicleId = query.vehicleId?.trim() ?? "";
        if (!vehicleId) {
          set.status = 400;
          return { message: "กรุณาระบุ vehicleId" };
        }

        const vehicle = await prisma.vehicle.findUnique({
          where: { id: vehicleId },
        });
        if (!vehicle) {
          set.status = 404;
          return { message: "ไม่พบข้อมูลรถ" };
        }

        const services = await prisma.service.findMany({
          where: { vehicleId },
        });

        for (const s of services) {
          try {
            if (s.pdfName) {
              const pdfPath = path.join(
                process.cwd(),
                "storage",
                "storage_pdf",
                s.pdfName
              );
              if (fs.existsSync(pdfPath)) await fs.promises.unlink(pdfPath);
            }
            if (s.imageName) {
              const imgPath = path.join(
                process.cwd(),
                "storage",
                "storage_imgs",
                s.imageName
              );
              if (fs.existsSync(imgPath)) await fs.promises.unlink(imgPath);
            }
          } catch (error) {
            console.error("ลบไฟล์ service ไม่สำเร็จ:", error);
          }
        }

        await prisma.$transaction([
          prisma.service.deleteMany({ where: { vehicleId } }),
          prisma.vehicle.deleteMany({ where: { id: vehicleId } }),
        ]);

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            actionType: "vehicleDelete",
            userId: user.id,
            actionDetail: `ลบรถทะเบียน ${vehicle.vehicleNumber} และไฟล์บริการทั้งหมดสำเร็จ`,
            ipAddress,
          },
        });

        return { message: "ลบรถและไฟล์บริการทั้งหมดสำเร็จ" };
      },
      {
        response: {
          200: t.Object({ message: t.String() }),
          400: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
        query: t.Object({
          vehicleId: t.String(),
        }),
      }
    );

    return app;
  });
