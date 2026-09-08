@echo off
title Build Ritu Desktop Bridge Executable (Production)
echo ========================================================
echo   Building Ritu Desktop Bridge.exe for Windows
echo ========================================================
echo.

:: Check for Python
python --version >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not installed or not in your PATH.
    echo Please install Python 3.10+ from https://www.python.org/
    pause
    exit /b 1
)

echo [1/3] Installing required build dependencies...
pip install --upgrade pyinstaller websockets pillow

echo.
echo [2/3] Compiling standalone executable with PyInstaller...
pyinstaller --noconfirm --onedir --windowed --name "Ritu Desktop Bridge" --hidden-import websockets --hidden-import websockets.legacy --hidden-import websockets.legacy.server --hidden-import PIL ritu-desktop-bridge.py

echo.
echo [3/3] Build Complete!
echo The standalone executable is located in:
echo   dist\Ritu Desktop Bridge\Ritu Desktop Bridge.exe
echo.
echo You can run 'Ritu Desktop Bridge.exe' directly, or run:
echo   dist\Ritu Desktop Bridge\Ritu Desktop Bridge.exe --install-autostart
echo to automatically start with Windows!
echo ========================================================
pause
