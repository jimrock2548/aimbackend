import { Elysia, t } from "elysia";
import { PrismaClient } from "@prisma/client";
import { jwt } from "@elysiajs/jwt";
import argon2 from "argon2";

const prisma = new PrismaClient();

export const authGuest = new Elysia()
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "super-secret",
    })
  )
  .group("/api/v1/auth/guest", (app) => {
    app.post(
      "/login",
      async ({ body, set, jwt, request }) => {
        const { email, password } = body;

        const user = await prisma.user.findFirst({
          where: { email },
          select: {
            id: true,
            email: true,
            password: true,
            branchId: true,
          },
        });

        if (!user || !user.password) {
          set.status = 404;
          return { message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
        }

        const isValid = await argon2.verify(user.password, password);
        if (!isValid) {
          set.status = 401;
          return { message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
        }

        const token = await jwt.sign({
          id: user.id,
          branchId: user.branchId,
          email: user.email,
          exp: "1h",
        });

        await prisma.log.create({
          data: {
            userId: user.id,
            actionType: "userLogin",
            actionDetail: "Login successful",
            ipAddress:
              request.headers.get("x-forwarded-for") ||
              request.headers.get("x-real-ip") ||
              "unknown",
          },
        });

        return {
          message: "เข้าสู่ระบบสำเร็จ",
          data: {
            token,
          },
        };
      },
      {
        body: t.Object({
          email: t.String({ minLength: 3 }),
          password: t.String({ minLength: 4 }),
        }),
        response: {
          200: t.Object({
            message: t.String(),
            data: t.Object({
              token: t.String(),
            }),
          }),
          401: t.Object({ message: t.String() }),
          404: t.Object({ message: t.String() }),
        },
      }
    );

    app.post(
      "/register",
      async ({ body, set, request }) => {
        const { email, password, confirmpassword, name } = body;

        if (password !== confirmpassword) {
          set.status = 400;
          return { message: "รหัสผ่านไม่ตรงกัน" };
        }
        const existingUser = await prisma.user.findFirst({
          where: { email },
        });

        if (existingUser) {
          set.status = 409;
          return { message: "มีผู้ใช้งานนี้อยู่แล้ว" };
        }
        const hashedPassword = await argon2.hash(password);

        const newUser = await prisma.user.create({
          data: {
            email,
            password: hashedPassword,
            name,
          },
        });

        const ipAddress =
          request.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
          request.headers.get("x-real-ip") ||
          "unknown";

        await prisma.log.create({
          data: {
            userId: newUser.id,
            actionType: "userRegister",
            actionDetail: "Register new user successfully",
            ipAddress,
          },
        });

        set.status = 201;
        return {
          message: "สมัครสมาชิกสำเร็จ",
          data: {
            email: newUser.email,
            name: newUser.name,
          },
        };
      },
      {
        body: t.Object({
          email: t.String({ minLength: 3 }),
          password: t.String({ minLength: 4 }),
          confirmpassword: t.String({ minLength: 4 }),
          name: t.String({ minLength: 1 }),
        }),
        response: {
          201: t.Object({
            message: t.String(),
            data: t.Object({
              email: t.String(),
              name: t.String(),
            }),
          }),
          409: t.Object({ message: t.String() }),
        },
      }
    );

    return app;
  });
