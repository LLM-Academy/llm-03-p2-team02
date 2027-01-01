@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js가 필요해요. https://nodejs.org & pause & exit /b)
node graph\serve.mjs
pause
