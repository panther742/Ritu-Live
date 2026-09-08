@echo off
title Uninstall Ritu Desktop Bridge Auto-Start
echo ========================================================
echo   Removing Ritu Desktop Bridge Auto-Start from Windows
echo ========================================================
echo.
python ritu-desktop-bridge.py --uninstall-autostart
echo.
echo ========================================================
echo   Removed from Windows startup.
echo ========================================================
pause
