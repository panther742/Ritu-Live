========================================================================
   RITU AI — WINDOWS DESKTOP COMPANION BRIDGE (PRODUCTION v2.4.0)
========================================================================

ARCHITECTURE:
  Ritu AI Web App (in Chrome/Edge or Electron)
        ↓
  Secure Local WebSocket & REST API (127.0.0.1:49215 / 49216)
        ↓
  Ritu Desktop Bridge (Native Windows Service / Tray Companion)
        ↓
  Windows 10/11 OS (Process execution, keyboard/mouse, media, vision)

------------------------------------------------------------------------
OPTION A: COMPILE STANDALONE "Ritu Desktop Bridge.exe" (RECOMMENDED)
------------------------------------------------------------------------
1. Double-click `build-bridge-exe.bat`.
   This will install PyInstaller (if needed) and produce:
     `dist\Ritu Desktop Bridge\Ritu Desktop Bridge.exe`

2. Run `Ritu Desktop Bridge.exe` on your Windows PC.
   It will run silently in the background and connect to Ritu automatically!

3. (Optional) Auto-Start with Windows:
   Run: `Ritu Desktop Bridge.exe --install-autostart`
   Or run `install_autorun.bat`.

------------------------------------------------------------------------
OPTION B: RUN WITH PYTHON DIRECTLY (FASTEST)
------------------------------------------------------------------------
1. Make sure Python 3.10+ is installed (with "Add Python to PATH" checked).
2. Double-click `RituDesktopBridge.bat`.
   It will automatically install `websockets` and `pillow` and start the bridge.

------------------------------------------------------------------------
OPTION C: BUILD INSTALLER (Inno Setup)
------------------------------------------------------------------------
1. Compile with Inno Setup using `Ritu_Desktop_Bridge_Setup.iss`.
2. Produces `Ritu_Desktop_Bridge_Setup.exe` with desktop icon and auto-start.

------------------------------------------------------------------------
VERIFYING EXECUTION IN RITU:
------------------------------------------------------------------------
- When the bridge starts, Ritu's indicator in the top header will switch to:
  🟢 Desktop Bridge — CONNECTED

- Safe Action Test:
  Click the Desktop Bridge indicator -> Diagnostics tab -> "Test Notepad Launch (Safe Action Test)"
  or tell Ritu: "Ritu, Notepad kholo".
  Windows Notepad will open and Ritu will confirm truthfully!
========================================================================
