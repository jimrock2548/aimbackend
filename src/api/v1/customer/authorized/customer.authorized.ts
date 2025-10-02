import { Elysia, t } from "elysia";
import { PrismaClient } from "@prisma/client";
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
          branch: t.Optional(t.String()),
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

    app.get("/getSingleCustomer", async ({ query, set, headers, jwt }) => {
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
      const customer = await prisma.customer.findUnique({
        where: { id: query.customerId },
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
      if (!customer) {
        set.status = 404;
        return { message: "ไม่พบลูกค้า" };
      }
      return {
        message: "ดึงข้อมูลลูกค้าสำเร็จ",
        data: { ...customer },
      };
    });

    app.get(
      "/list",
      async ({ set, headers, jwt }) => {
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
        const customers = await prisma.customer.findMany({
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
          },
          orderBy: { createdAt: "desc" },
        });
        return {
          message: "ดึงข้อมูลลูกค้าสำเร็จ",
          data: customers,
        };
      },
      {
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Array(
              t.Object({
                id: t.String(),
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
        // const customer = await prisma.customer.findMany({
        //   where: {
        //     OR: [
        //       { firstName: { contains: query.keyword, mode: "insensitive" } },
        //       { lastName: { contains: query.keyword, mode: "insensitive" } },
        //       { phone: { contains: query.keyword } },
        //     ],
        //   },
        //   select: {
        //     id: true,
        //     firstName: true,
        //     lastName: true,
        //     phone: true,
        //   },
        // });

        const customer = await prisma.$queryRaw<
          { id: string; firstName: string; lastName: string; phone: string }[]
        >`
          SELECT id, "firstName", "lastName", phone
          FROM "customer"
          WHERE LOWER("firstName") LIKE LOWER(${`%${query.keyword}%`})
          OR LOWER("lastName") LIKE LOWER(${`%${query.keyword}%`})
          OR phone LIKE ${`%${query.keyword}%`}
        `;

        console.log(customer);
        return {
          message: "ค้นหาลูกค้าสำเร็จ",
          data: customer,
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
              })
            ),
          }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

    return app;
  });
