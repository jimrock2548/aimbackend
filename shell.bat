@echo off
set /p name=Enter the name: 

@REM REM Guest file
@REM mkdir src\api\v1\%name%\guest
@REM echo import { Elysia } from "elysia";  > src\api\v1\%name%\guest\%name%.guest.ts
@REM echo export const %name%Guest = new Elysia().group( >> src\api\v1\%name%\guest\%name%.guest.ts
@REM echo   "/api/v1/%name%/guest", >> src\api\v1\%name%\guest\%name%.guest.ts
@REM echo   (app^) => { >> src\api\v1\%name%\guest\%name%.guest.ts
@REM echo     return app; >> src\api\v1\%name%\guest\%name%.guest.ts
@REM echo   } >> src\api\v1\%name%\guest\%name%.guest.ts
@REM echo ); >> src\api\v1\%name%\guest\%name%.guest.ts

REM Authorized file
mkdir src\api\v1\%name%\authorized
echo import { Elysia } from "elysia";  > src\api\v1\%name%\authorized\%name%.authorized.ts
echo export const %name%Authorized = new Elysia().group( >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo   "/api/v1/%name%/authorized", >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo   (app^) => { >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo     return app; >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo   } >> src\api\v1\%name%\authorized\%name%.authorized.ts
echo ); >> src\api\v1\%name%\authorized\%name%.authorized.ts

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
