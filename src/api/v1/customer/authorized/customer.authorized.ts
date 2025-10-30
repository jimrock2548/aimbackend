import { Elysia, t } from "elysia";
import { Prisma, PrismaClient } from "@prisma/client";
import { jwt } from "@elysiajs/jwt";
import {
  decryptFromString,
  encryptToString,
  generateKey,
} from "../../../../utils/encryption";

const prisma = new PrismaClient();

export const customerAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
      exp: "180s",
    })
  )
  .group("/api/v1/customer/authorized", (app) => {
    app.post(
      "/create",
      async ({ body, set, headers, jwt, request }) => {
        const { idCardOrTax, firstName, lastName, phone } = body;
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

        const existingCustomer = await prisma.customer.findFirst({
          where: { firstName, lastName, branchId: payload.branchId },
          select: {
            idCardOrTax: true,
            key: true,
          },
        });

        const keyForDecryption = existingCustomer?.key
          ? await crypto.subtle.importKey(
              "raw",
              Buffer.from(existingCustomer.key, "base64"),
              { name: "AES-GCM" },
              true,
              ["decrypt"]
            )
          : null;

        if (
          existingCustomer &&
          existingCustomer.idCardOrTax &&
          keyForDecryption
        ) {
          const decryptedIdCardOrTax = await decryptFromString(
            existingCustomer.idCardOrTax,
            keyForDecryption
          );

          if (decryptedIdCardOrTax === idCardOrTax) {
            set.status = 400;
            return { message: "ลูกค้ารายนี้มีอยู่แล้ว" };
          }
        }

        const key = await generateKey();
        const encryptedIdCardOrTax = await encryptToString(idCardOrTax, key);

        const newCustomer = await prisma.customer.create({
          data: {
            firstName,
            lastName,
            phone,
            idCardOrTax: encryptedIdCardOrTax,
            key: Buffer.from(
              await crypto.subtle.exportKey("raw", key)
            ).toString("base64"),
            branchId: payload.branchId,
          },
        });

        // const newCustomers = await prisma.$queryRaw`
        //   INSERT INTO "customer" ("firstName", "lastName", "phone", "idCardOrTax", "key", "branchId")
        //   VALUES (
        //     ${firstName},
        //     ${lastName},
        //     ${phone},
        //     ${encryptedIdCardOrTax},
        //     ${Buffer.from(await crypto.subtle.exportKey("raw", key)).toString(
        //       "base64"
        //     )},
        //     ${payload.branchId}
        //   )
        //   RETURNING *;
        // `;

        const currentDate = new Date();
        const month = currentDate.getMonth() + 1;
        const year = currentDate.getFullYear() + 543;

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
              totalCustomers: (existingAnalytics.totalCustomers ?? 0) + 1,
            },
          });
        } else {
          await prisma.analytics.create({
            data: {
              branchId: payload.branchId,
              month,
              year,
              totalCustomers: 1,
              totalServices: 0,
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
            actionType: "customerAdd",
            actionDetail: `สร้างลูกค้า ${firstName} ${lastName} สำเร็จ`,
            ipAddress,
          },
        });

        return { message: "สร้างลูกค้าสำเร็จ" };
      },
      {
        body: t.Object({
          idCardOrTax: t.String(),
          firstName: t.String(),
          lastName: t.String(),
          phone: t.String(),
        }),
        response: {
          200: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

    app.get(
      "/list",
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
        if (
          !payload ||
          !payload.id ||
          typeof payload.id !== "string" ||
          !payload.branchId ||
          typeof payload.branchId !== "string"
        ) {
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

        const data = await prisma.$queryRaw<
          {
            customerId: string;
            firstName: string;
            lastName: string;
            phone: string;
            vehicleCount: bigint;
            serviceCount: bigint;
          }[]
        >(Prisma.sql`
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
      WHERE c."branchId" = ${branchId}
      ${cursor ? Prisma.sql`AND c.id > ${cursor}` : Prisma.empty}
      GROUP BY c.id, c."firstName", c."lastName", c.phone
      ORDER BY c.id ASC
      LIMIT ${limit};
    `);
        const totalCount = await prisma.customer.count({
          where: { branchId },
        });

        const customers = data.map((row) => ({
          ...row,
          vehicleCount: Number(row.vehicleCount),
          serviceCount: Number(row.serviceCount),
        }));

        const nextCursor =
          customers.length > 0
            ? customers[customers.length - 1].customerId
            : null;

        return {
          message: "ดึงข้อมูลลูกค้าสำเร็จ",
          data: customers,
          nextCursor,
          totalCount,
        };
      },
      {
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Array(
              t.Object({
                customerId: t.String(),
                firstName: t.String(),
                lastName: t.String(),
                phone: t.String(),
                vehicleCount: t.Number(),
                serviceCount: t.Number(),
              })
            ),
            nextCursor: t.Union([t.String(), t.Null()]),
            totalCount: t.Number(),
          }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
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
        if (keyword.length < 2) {
          const recent = await prisma.customer.findMany({
            take: 20,
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
            },
          });
          return { message: "โหลดลูกค้าล่าสุด", data: recent };
        }

        const customers = await prisma
          .$queryRaw<
            {
              id: string;
              firstName: string;
              lastName: string;
              phone: string;
              vehicleCount: bigint;
              serviceCount: bigint;
            }[]
          >(
            Prisma.sql`
          SELECT 
            c.id,
            c."firstName",
            c."lastName",
            c.phone,
            COUNT(DISTINCT v.id) AS "vehicleCount",
            COUNT(DISTINCT s.id) AS "serviceCount"
          FROM customer c
          LEFT JOIN vehicle v ON v."customerId" = c.id
          LEFT JOIN service s ON s."vehicleId" = v.id
          WHERE (
            c."firstName" ILIKE ${`%${keyword}%`} OR
            c."lastName" ILIKE ${`%${keyword}%`} OR
            c.phone LIKE ${`%${keyword}%`}
          )
          GROUP BY c.id, c."firstName", c."lastName", c.phone
          ORDER BY c."firstName" ASC
          LIMIT 50;
        `
          )
          .then((data) =>
            data.map((row) => ({
              ...row,
              vehicleCount: Number(row.vehicleCount),
              serviceCount: Number(row.serviceCount),
            }))
          );

        return {
          message: customers.length
            ? "ค้นหาลูกค้าสำเร็จ"
            : "ไม่พบลูกค้าที่ตรงกับคำค้น",
          data: customers,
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
                id: t.String(),
                firstName: t.String(),
                lastName: t.String(),
                phone: t.String(),
                vehicleCount: t.Number(),
                serviceCount: t.Number(),
              })
            ),
          }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

    app.get("/getmore", async ({ query, set, headers, jwt }) => {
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

      const customerId = query.customerId?.trim() ?? "";
      if (!customerId) {
        set.status = 400;
        return { message: "กรุณาระบุ customerId" };
      }

      const data = await prisma.customer.findUnique({
        where: { id: customerId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          vehicles: {
            select: {
              id: true,
              vehicleNumber: true,
              services: {
                select: {
                  id: true,
                  serviceType: true,
                  createdAt: true,
                },
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
      });

      return { message: "ดึงข้อมูลสำเร็จ", data: data };
    });

    app.patch(
      "/edit",
      async ({ query, body, set, headers, jwt }) => {
        const { firstName, lastName, phone } = body;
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
        const customerId = query.customerId?.trim() ?? "";
        if (!customerId) {
          set.status = 400;
          return { message: "กรุณาระบุ customerId" };
        }
        const customer = await prisma.customer.findUnique({
          where: { id: customerId },
        });
        if (!customer) {
          set.status = 404;
          return { message: "ไม่พบลูกค้า" };
        }
        await prisma.customer.update({
          where: { id: customerId },
          data: { firstName, lastName, phone },
        });

        // const updatedCustomer = await prisma.$queryRaw`
        //   UPDATE "customer"
        //   SET
        //     "firstName" = ${firstName},
        //     "lastName" = ${lastName},
        //     "phone" = ${phone}
        //   WHERE "id" = ${customerId}
        //   RETURNING *;
        // `;
        const ipAddress = headers["x-forwarded-for"]
          ? headers["x-forwarded-for"].split(",")[0].trim()
          : headers["x-real-ip"] || "unknown";
        await prisma.log.create({
          data: {
            actionType: "customerEdit",
            userId: user.id,
            actionDetail: `แก้ไขข้อมูลลูกค้าจาก ${customer.firstName} ${customer.lastName} ${customer.phone} เป็น ${firstName} ${lastName} ${phone} สำเร็จ`,
            ipAddress,
          },
        });
        return { message: "แก้ไขข้อมูลสำเร็จ" };
      },
      {
        body: t.Object({
          firstName: t.String(),
          lastName: t.String(),
          phone: t.String(),
        }),
        response: {
          200: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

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
        const customerId = query.customerId?.trim() ?? "";
        if (!customerId) {
          set.status = 400;
          return { message: "กรุณาระบุ customerId" };
        }
        const customer = await prisma.customer.findUnique({
          where: { id: customerId },
        });
        if (!customer) {
          set.status = 404;
          return { message: "ไม่พบลูกค้า" };
        }
        await prisma.$transaction([
          prisma.service.deleteMany({
            where: {
              vehicle: { customerId },
            },
          }),
          prisma.vehicle.deleteMany({
            where: { customerId },
          }),
          prisma.customer.delete({
            where: { id: customerId },
          }),
        ]);

        // await prisma.$queryRawUnsafe(`
        //   BEGIN;
        //   DELETE FROM "service"
        //   WHERE "vehicleId" IN (
        //     SELECT "id" FROM "vehicle" WHERE "customerId" = ${customerId}
        //   );
        //   DELETE FROM "vehicle"
        //   WHERE "customerId" = ${customerId};
        //   DELETE FROM "customer"
        //   WHERE "id" = ${customerId};
        //   COMMIT;
        // `);
        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            actionType: "customerDelete",
            userId: user.id,
            actionDetail: `ลบลูกค้า ${customer.firstName} ${customer.lastName} สำเร็จ`,
            ipAddress,
          },
        });
        return { message: "ลบลูกค้าสำเร็จ" };
      },
      {
        response: {
          200: t.Object({ message: t.String() }),
          400: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
        query: t.Object({
          customerId: t.String(),
        }),
      }
    );

    return app;
  });
