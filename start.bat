@echo off
setlocal
title Resume Reviewer launcher
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode

if not exist "server\.env" goto makeenv
:envdone

if not exist "server\node_modules" goto installserver
:serverdone

if not exist "client\node_modules" goto installclient
:clientdone

rem Start the practice AI only when server\.env points at it (no real OpenAI key yet).
findstr /B /C:"OPENAI_BASE_URL=" "server\.env" >nul 2>nul
if not errorlevel 1 start "Resume Reviewer - practice AI" /D "%~dp0server" cmd /k npm run mock-ai

start "Resume Reviewer - server" /D "%~dp0server" cmd /k npm start
start "Resume Reviewer - website" /D "%~dp0client" cmd /k npm run dev

echo.
echo Starting Resume Reviewer. Your browser opens in a few seconds...
timeout /t 8 /nobreak >nul
start "" http://localhost:5173
echo.
echo Resume Reviewer is running. Keep the black windows open while you use it.
echo To stop everything, double-click stop.bat
timeout /t 6 >nul
exit /b 0

:nonode
echo.
echo Node.js is not installed. Download it from https://nodejs.org and run this file again.
echo.
pause
exit /b 1

:makeenv
echo First run: creating server\.env in practice mode. No OpenAI key is needed.
for /f %%i in ('powershell -nologo -command "[guid]::NewGuid().ToString()+[guid]::NewGuid().ToString()"') do set SECRET=%%i
(
echo JWT_SECRET=%SECRET%
echo OPENAI_API_KEY=mock
echo OPENAI_BASE_URL=http://localhost:5999/v1
echo CLIENT_URL=http://localhost:5173
echo CORS_ORIGINS=http://localhost:5173
) > "server\.env"
goto envdone

:installserver
echo Installing server packages. This can take a few minutes...
pushd server
call npm install --fetch-retries=5 --fetch-retry-mintimeout=20000
popd
if not exist "server\node_modules" goto installfailed
goto serverdone

:installclient
echo Installing website packages. This can take a few minutes...
pushd client
call npm install --fetch-retries=5 --fetch-retry-mintimeout=20000
popd
if not exist "client\node_modules" goto installfailed
goto clientdone

:installfailed
echo.
echo The install did not finish, usually because the internet connection dropped.
echo Run start.bat again to retry.
echo.
pause
exit /b 1
