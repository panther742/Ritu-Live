@echo off
title Install Ritu Desktop Bridge Auto-Start
echo ========================================================
echo   Configuring Ritu Desktop Bridge Auto-Start on Windows
echo ========================================================
echo.
python ritu-desktop-bridge.py --install-autostart
echo.
echo ========================================================
echo   Setup Complete! The bridge will start on Windows boot.
echo ========================================================
pause
