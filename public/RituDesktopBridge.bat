@echo off
TITLE Ritu AI - Windows Desktop Companion Bridge
COLOR 0A
CLS

echo ================================================================
echo           RITU AI - WINDOWS DESKTOP COMPANION BRIDGE
echo ================================================================
echo.

:: 1. Check Python installation
where python >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not found in your Windows PATH!
    echo.
    echo Please install Python 3.10+ from:
    echo   https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during installation.
    echo.
    pause
    exit /b 1
)

echo [*] Python detected. Checking and installing required dependencies...
python -m pip install --quiet --upgrade pip >nul 2>&1
python -m pip install --quiet websockets pillow >nul 2>&1

echo [*] Starting Ritu Desktop Bridge on 127.0.0.1:49215...
echo.
python ritu-desktop-bridge.py

IF %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Bridge process exited with error code %ERRORLEVEL%.
    pause
)
