@echo off
chcp 65001 >nul
cd /d "%~dp0functions"
set N=
set /p N=몇 개 넣을까요? (그냥 Enter 는 오늘 한도까지): 
call npx tsx scripts/auto-collect.ts %N%
pause
