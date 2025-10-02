import jwt from "@elysiajs/jwt";
import { PrismaClient } from "@prisma/client";
import { Elysia } from "elysia";

const prisma = new PrismaClient();

export const analysisAuthorized = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
    })
  )
  .group("/api/v1/analysis/authorized", (app) => {
    app.get("/all", async ({ jwt, set, headers }) => {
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
      const customerCount = await prisma.customer.count({
        where: { branchId: payload.branchId },
      });
      const vehicleCount = await prisma.vehicle.count({
        where: { customer: { branchId: payload.branchId } },
      });

      return {
        message: "ข้อมูลการวิเคราะห์",
        data: {
          customerCount,
          vehicleCount,
        },
      };
    });

    return app;
  });
