import { Elysia } from "elysia";
import { swagger } from "@elysiajs/swagger";
import cors from "@elysiajs/cors";
import { authAuthorized } from "./api/v1/auth/authorized/auth.authorized";
import { authGuest } from "./api/v1/auth/guest/auth.guest";
import { customerAuthorized } from "./api/v1/customer/authorized/customer.authorized";
import { vehicleAuthorized } from "./api/v1/vehicle/authorized/vehicle.authorized";
import { inclassGuest } from "./api/v1/inclass/guest/inclass.guest";
import { fileAuthorized } from "./api/v1/file/authorized/file.authorized";
import { analysisAuthorized } from "./api/v1/analysis/authorized/analysis.authorized";
import { vehicleGuest } from "./api/v1/vehicle/guest/vehicle.guest";
import { lineAuthorized } from "./api/v1/line/authorized/line.authorized";
import { configsiteAuthorized } from "./api/v1/configsite/authorized/configsite.authorized";

const app = new Elysia()
  .use(
    cors({
      origin: ["https://preview.kivotos.sh", "http://localhost:3000"],
      credentials: true,
    })
  )
  .use(
    swagger({
      documentation: {
        security: [{ bearerAuth: [] }],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
    })
  )
  .get("/", () => "Hello Elysia")
  .use(authAuthorized)
  .use(authGuest)
  .use(customerAuthorized)
  .use(vehicleAuthorized)
  .use(vehicleGuest)
  .use(inclassGuest)
  .use(fileAuthorized)
  .use(analysisAuthorized)
  .use(lineAuthorized)
  .use(configsiteAuthorized)
  .listen({ port: 4000, hostname: "0.0.0.0" });

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
);
