@echo off
setlocal
cd /d "%~dp0"

set "NODE_FOUND="
where node >nul 2>nul && set "NODE_FOUND=1"

if not defined NODE_FOUND (
  if exist "%ProgramFiles%\nodejs\node.exe" (
    set "PATH=%ProgramFiles%\nodejs;%PATH%"
    set "NODE_FOUND=1"
  )
)
if not defined NODE_FOUND (
  if exist "%ProgramFiles(x86)%\nodejs\node.exe" (
    set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
    set "NODE_FOUND=1"
  )
)
if not defined NODE_FOUND (
  if exist "%LocalAppData%\Programs\nodejs\node.exe" (
    set "PATH=%LocalAppData%\Programs\nodejs;%PATH%"
    set "NODE_FOUND=1"
  )
)

if not defined NODE_FOUND (
  echo.
  echo PlanHub needs Node.js 20 or newer.
  echo Download it from https://nodejs.org/ and run this file again.
  echo.
  pause
  exit /b 1
)

node "%~dp0scripts\launch.mjs" %*
if errorlevel 1 pause
