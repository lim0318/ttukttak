@echo off
chcp 65001 >nul
cd /d "%~dp0functions"
call npx tsx scripts/import-web.ts
pause
