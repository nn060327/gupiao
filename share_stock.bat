@echo off
title Stock_Share_SSH
color 0B

echo ===================================================
echo       MARKET INSIGHT PRO - INSTANT SHARE
echo ===================================================
echo.
echo [STEP 1] Starting Local Server...
start "Market Insight Server" cmd /c "npm run dev"
echo Waiting 10 seconds for server to warm up...
timeout /t 10 >nul

echo.
echo [STEP 2] Creating Secure Tunnel...
echo.
echo * Connectting to Serveo.net...
echo * If asked "Are you sure you want to continue connecting?", type 'yes' and Enter.
echo.
echo ===================================================
echo    YOUR PUBLIC LINK WILL APPEAR BELOW (GREEN)
echo ===================================================
echo class="success"> Forwarding HTTP traffic from https://....serveo.net
echo.

ssh -o StrictHostKeyChecking=no -R 80:localhost:5050 serveo.net

pause
