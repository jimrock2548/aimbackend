import { Elysia } from "elysia";

export const authAuthorized = new Elysia().group(
  "/api/v1/auth/authorized",
  (app) => {
    return app.get("/", () => "auth authorized endpoint");
  }
);
