@echo off
echo ===========================================
echo   Starting Market Insight Pro V3 ...
echo ===========================================
echo.
echo Please wait for the application to initialize...
echo The browser will open shortly at http://localhost:5050
echo.
echo If the browser shows "Connection Refused", please wait a few seconds and refresh the page.
echo.

start "" "http://localhost:5050"

call npm run dev

echo.
echo Application Stopped.
pause
