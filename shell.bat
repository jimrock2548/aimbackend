@echo off
set /p name=Enter the name: 

REM Guest file
mkdir src\api\v1\%name%\guest
echo import { Elysia } from "elysia";  > src\api\v1\%name%\guest\%name%.guest.ts
echo export const %name%Guest = new Elysia().group( >> src\api\v1\%name%\guest\%name%.guest.ts
echo   "/api/v1/%name%/guest", >> src\api\v1\%name%\guest\%name%.guest.ts
echo   (app^) => { >> src\api\v1\%name%\guest\%name%.guest.ts
echo     return app; >> src\api\v1\%name%\guest\%name%.guest.ts
echo   } >> src\api\v1\%name%\guest\%name%.guest.ts
echo ); >> src\api\v1\%name%\guest\%name%.guest.ts

@REM REM Authorized file
@REM mkdir src\api\v1\%name%\authorized
@REM echo import { Elysia } from "elysia";  > src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo export const %name%Authorized = new Elysia().group( >> src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo   "/api/v1/%name%/authorized", >> src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo   (app^) => { >> src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo     return app; >> src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo   } >> src\api\v1\%name%\authorized\%name%.authorized.ts
@REM echo ); >> src\api\v1\%name%\authorized\%name%.authorized.ts

REM Restricted file
@REM mkdir src\api\v1\%name%\restricted
@REM echo import { Elysia } from "elysia";  > src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo export const %name%Restricted = new Elysia().group( >> src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo   "/api/v1/%name%/restricted", >> src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo   (app^) => { >> src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo     return app; >> src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo   } >> src\api\v1\%name%\restricted\%name%.restricted.ts
@REM echo ); >> src\api\v1\%name%\restricted\%name%.restricted.ts

REM Internal file

@REM mkdir src\api\v1\%name%\internal
@REM echo import { Elysia } from "elysia";  > src\api\v1\%name%\internal\%name%.internal.ts
@REM echo export const %name%Internal = new Elysia().group( >> src\api\v1\%name%\internal\%name%.internal.ts
@REM echo   "/api/v1/%name%/internal", >> src\api\v1\%name%\internal\%name%.internal.ts
@REM echo   (app^) => { >> src\api\v1\%name%\internal\%name%.internal.ts
@REM echo     return app; >> src\api\v1\%name%\internal\%name%.internal.ts
@REM echo   } >> src\api\v1\%name%\internal\%name%.internal.ts
@REM echo ); >> src\api\v1\%name%\internal\%name%.internal.ts

echo Generation complete for: %name%
pause
