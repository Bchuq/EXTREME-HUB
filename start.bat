@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. & pause & exit /b 1)
if not exist "node_modules" (
  echo Installing dependencies...
  call npm.cmd install
  if errorlevel 1 (echo Dependency installation failed. & pause & exit /b 1)
)
echo Starting Extreme Hub...
call npm.cmd run dev
if errorlevel 1 (echo Server stopped with an error. & pause)
endlocal
