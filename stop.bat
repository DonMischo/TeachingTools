@echo off
echo Stopping TT - Teaching Tools...
findstr /b /c:"TT_MODE=native" .env >nul 2>&1
if %ERRORLEVEL% equ 0 (
    node desktop\native.js stop
    exit /b
)
docker compose down
echo Done.
