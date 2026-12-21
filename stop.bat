@echo off
rem Stops the servers by the ports they use (5000 = server, 5173 = website, 5999 = practice AI).
for %%p in (5000 5173 5999) do (
  for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":%%p " ^| findstr LISTENING') do (
    taskkill /PID %%a /T /F >nul 2>nul
  )
)
echo.
echo Resume Reviewer stopped. You can close the black windows that are still open.
timeout /t 4 >nul
