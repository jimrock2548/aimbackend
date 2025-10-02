import { Elysia } from "elysia";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const branchAuthorized = new Elysia().group(
  "/api/v1/branch/authorized",
  (app) => {
    app.get("/branch", async () => {
      const branches = await prisma.branch.findMany({
        select: {
          id: true,
          name: true,
        },
      });
      return branches;
    });
    return app;
  }
);
