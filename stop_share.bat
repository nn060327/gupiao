@echo off
color 0C
echo ===================================================
echo       STOPPING REMOTE ACCESS
echo ===================================================
echo.

echo [1/3] Closing Tunnel Window...
taskkill /FI "WINDOWTITLE eq Stock_Share_SSH*" /T /F >nul 2>&1

echo [2/3] Closing Server Window...
taskkill /FI "WINDOWTITLE eq Market Insight Server*" /T /F >nul 2>&1

echo [3/3] Cleaning up background processes (SSH/Node)...
taskkill /F /IM ssh.exe >nul 2>&1
:: Optional: Killing node might be too aggressive if you are developing, 
:: but guarantees the port is freed. Uncomment the next line if port 5050 stays busy.
:: taskkill /F /IM node.exe >nul 2>&1

echo.
echo [SUCCESS] Remote access has been turned OFF.
echo Your website is now only visible on your local computer.
echo.
pause
