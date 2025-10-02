import { Elysia } from "elysia";
import fs from "fs";
import path from "path";

export const fileAuthorized = new Elysia().group(
  "/api/v1/file/authorized",
  (app) => {
    app.get("/file/:name", ({ params, set }) => {
      const fileName = params.name;
      const ext = fileName.split(".").pop()?.toLowerCase();
      const folder = ext === "pdf" ? "storage_pdf" : "storage_imgs";

      // ใช้ process.cwd() ให้เป็น root ของโปรเจกต์
      const filePath = path.join(process.cwd(), "storage", folder, fileName);

      console.log("Serving file from:", filePath);

      if (!fs.existsSync(filePath)) {
        set.status = 404;
        return { message: "ไม่พบไฟล์" };
      }

      // Content-Type
      const contentTypes: Record<string, string> = {
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        pdf: "application/pdf",
      };

      set.headers["Content-Type"] =
        contentTypes[ext || ""] || "application/octet-stream";

      return fs.readFileSync(filePath);
    });

    return app;
  }
);
