import { Elysia, t } from "elysia";
import { PrismaClient } from "@prisma/client";
import { jwt } from "@elysiajs/jwt";

const prisma = new PrismaClient();

export const authAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
      exp: "180s",
    })
  )
  .group("/api/v1/auth/authorized", (app) => {
    app.get(
      "/me",
      async ({ jwt, set, headers }) => {
        const auth = headers.authorization;
        if (!auth) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }

        const token = auth.split(" ")[1];
        const payload = await jwt.verify(token);

        if (!payload || !payload.id || typeof payload.id !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }

        const user = await prisma.user.findUnique({
          where: { id: payload.id },
          select: {
            id: true,
            branchId: true,
            name: true,
            email: true,
          },
        });

        if (!user) {
          set.status = 404;
          return { message: "ไม่พบผู้ใช้" };
        }

        return {
          message: "ข้อมูลผู้ใช้",
          data: user,
        };
      },
      {
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Object({
              id: t.String(),
              branchId: t.String(),
              name: t.String(),
              email: t.String(),
            }),
          }),
          401: t.Object({
            message: t.String(),
          }),
          404: t.Object({
            message: t.String(),
          }),
        },
      }
    );
    app.post(
      "/logout",
      async ({ headers, set, request, jwt }) => {
        const auth = headers.authorization;

        if (!auth) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }

        const token = auth.split(" ")[1];
        const payload = await jwt.verify(token);

        if (!payload || !payload.id || typeof payload.id !== "string") {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }

        const userId = payload.id;

        const blacklisted = await prisma.blackListJWT.findUnique({
          where: { token },
        });

        if (blacklisted) {
          set.status = 401;
          return { message: "โทเค็นไม่ถูกต้อง" };
        }

        await prisma.blackListJWT.create({
          data: { token },
        });

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            userId: userId,
            actionType: "userLogout",
            actionDetail: "Logout successful",
            ipAddress,
          },
        });

        return { message: "ออกจากระบบสำเร็จ" };
      },
      {
        response: {
          200: t.Object({ message: t.String() }),
          401: t.Object({ message: t.String() }),
        },
      }
    );

    app.post("/validateToken", async ({ headers, set, jwt }) => {
      const auth = headers.authorization;
      if (!auth) {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      const token = auth.split(" ")[1];
      const payload = await jwt.verify(token);

      if (!payload || !payload.id || typeof payload.id !== "string") {
        set.status = 401;
        return { message: "โทเค็นไม่ถูกต้อง" };
      }
      return { message: "โทเค็นถูกต้อง" };
    });

    return app;
  });
