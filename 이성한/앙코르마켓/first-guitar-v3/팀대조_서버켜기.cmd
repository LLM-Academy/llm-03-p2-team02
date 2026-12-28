@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.18 or newer is required: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules\@anthropic-ai\sdk (
  echo Installing packages. This runs only once.
  call npm ci || (pause & exit /b 1)
)
node --env-file-if-exists=.env server\team.mjs
pause
