@echo off
set /p name=Enter the name: 

mkdir src\api\v1\%name%\guest
mkdir src\api\v1\%name%\authorized

echo import { Elysia } from "elysia"; > src\api\v1\%name%\guest\%name%.guest.ts
echo export const %name%Guest = new Elysia().group("/api/v1/%name%/guest", app => { >> src\api\v1\%name%\guest\%name%.guest.ts
echo     app.get("/", () => "%name% guest endpoint"); >> src\api\v1\%name%\guest\%name%.guest.ts
echo }); >> src\api\v1\%name%\guest\%name%.guest.ts

echo import { Elysia } from "elysia"; > src\api\v1\%name%\authorized\%name%.authorized.ts
echo export const %name%Authorized = new Elysia().group("/api/v1/%name%/authorized", app => { >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo     app.get("/", () => "%name% authorized endpoint"); >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo }); >> src\api\v1\%name%\authorized\%name%.authorized.ts

echo Generation complete for: %name%
pause
