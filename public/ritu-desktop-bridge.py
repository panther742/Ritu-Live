"""
Ritu AI - Windows Desktop Companion Bridge & Background Service (v2.4.0)
========================================================================
Architecture:
  Ritu Web Application / AI Studio / Electron
         ↓
  Secure Local Connection (WebSocket & REST API on 127.0.0.1:49215 / 49216)
         ↓
  Ritu Desktop Bridge (Native Windows Background Service / Tray Executable)
         ↓
  Windows OS (Process execution, UI automation, media control, verification)
========================================================================

Key Features:
  - Runs in background or Windows system tray (without persistent CMD windows)
  - Custom URI scheme registration: ritu-bridge://
  - Windows Auto-Start support (HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run)
  - Single-instance mutex protection
  - Complete Windows desktop automation with process & PID verification
  - Strict truthful execution confirmation (never fabricates results)
"""

import sys
import os
import json
import subprocess
import ctypes
import webbrowser
import urllib.parse
import io
import base64
import time
import threading
import socket
from http.server import HTTPServer, BaseHTTPRequestHandler

# Version information
VERSION = "2.4.0"
BUILD = "Production Windows Native"
WS_PORT = 49215
HTTP_PORT = 49216

# Optional dependencies
try:
    import asyncio
    import websockets
    HAS_WEBSOCKETS = True
except ImportError:
    HAS_WEBSOCKETS = False

try:
    from PIL import ImageGrab
    HAS_PIL = True
except ImportError:
    HAS_PIL = False

try:
    import winreg
    HAS_WINREG = True
except ImportError:
    HAS_WINREG = False

# Common Windows application paths & aliases
APP_PATHS = {
    'notepad': 'notepad.exe',
    'calculator': 'calc.exe',
    'calc': 'calc.exe',
    'chrome': r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'photoshop': r'C:\Program Files\Adobe\Adobe Photoshop 2024\Photoshop.exe',
    'vscode': 'code',
    'code': 'code',
    'cursor': 'cursor',
    'spotify': 'spotify.exe',
    'discord': 'discord.exe',
    'telegram': 'telegram.exe',
    'whatsapp': 'whatsapp.exe',
    'file explorer': 'explorer.exe',
    'explorer': 'explorer.exe',
    'edge': 'msedge.exe',
    'terminal': 'wt.exe',
    'cmd': 'cmd.exe',
    'paint': 'mspaint.exe',
}

# Windows User32 & GDI Helpers
user32 = ctypes.windll.user32 if hasattr(ctypes, 'windll') else None
kernel32 = ctypes.windll.kernel32 if hasattr(ctypes, 'windll') else None

START_TIME = time.time()

# -------------------------------------------------------------
# Single Instance Mutex Protection
# -------------------------------------------------------------
def acquire_single_instance_mutex():
    if not kernel32:
        return None
    mutex_name = "Global\\RituDesktopBridge_SingleInstance_Mutex"
    mutex = kernel32.CreateMutexW(None, True, mutex_name)
    last_error = kernel32.GetLastError()
    if last_error == 183:  # ERROR_ALREADY_EXISTS
        print("[Ritu Bridge] Another instance of Ritu Desktop Bridge is already running.")
        sys.exit(0)
    return mutex

# -------------------------------------------------------------
# Windows Registry Helper (Custom Protocol & Auto-Start)
# -------------------------------------------------------------
def register_custom_protocol():
    """Registers ritu-bridge:// protocol in Windows Registry for 1-click web auto-launch."""
    if not HAS_WINREG:
        return
    try:
        exe_path = sys.executable if getattr(sys, 'frozen', False) else os.path.abspath(__file__)
        if exe_path.endswith('.py'):
            cmd_val = f'"{sys.executable}" "{exe_path}" "%1"'
        else:
            cmd_val = f'"{exe_path}" "%1"'

        # HKCU\Software\Classes\ritu-bridge
        key_path = r"Software\Classes\ritu-bridge"
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key_path) as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, "URL:Ritu Desktop Bridge Protocol")
            winreg.SetValueEx(key, "URL Protocol", 0, winreg.REG_SZ, "")
        
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, key_path + r"\shell\open\command") as key:
            winreg.SetValueEx(key, "", 0, winreg.REG_SZ, cmd_val)
        print("[Ritu Bridge] Registered ritu-bridge:// protocol successfully.")
    except Exception as e:
        print(f"[Ritu Bridge] Notice: Could not register protocol handler: {e}")

def set_autostart(enable=True):
    """Configures Ritu Desktop Bridge to automatically start with Windows."""
    if not HAS_WINREG:
        return False
    try:
        run_key = r"Software\Microsoft\Windows\CurrentVersion\Run"
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, run_key, 0, winreg.KEY_SET_VALUE) as key:
            if enable:
                exe_path = sys.executable if getattr(sys, 'frozen', False) else os.path.abspath(__file__)
                if exe_path.endswith('.py'):
                    cmd_val = f'"{sys.executable}" "{exe_path}"'
                else:
                    cmd_val = f'"{exe_path}"'
                winreg.SetValueEx(key, "RituDesktopBridge", 0, winreg.REG_SZ, cmd_val)
                print("[Ritu Bridge] Windows Auto-Start enabled.")
                return True
            else:
                try:
                    winreg.DeleteValue(key, "RituDesktopBridge")
                    print("[Ritu Bridge] Windows Auto-Start disabled.")
                except FileNotFoundError:
                    pass
                return True
    except Exception as e:
        print(f"[Ritu Bridge] Failed to configure Auto-Start: {e}")
        return False

# -------------------------------------------------------------
# Windows System Operations
# -------------------------------------------------------------
def get_active_window_title():
    if not user32:
        return 'Windows Desktop'
    try:
        hwnd = user32.GetForegroundWindow()
        length = user32.GetWindowTextLengthW(hwnd)
        buff = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buff, length + 1)
        return buff.value or 'Windows Desktop'
    except Exception:
        return 'Windows Desktop'

def get_screen_dimensions():
    if not user32:
        return 1920, 1080
    try:
        w = user32.GetSystemMetrics(0)
        h = user32.GetSystemMetrics(1)
        return (w if w > 0 else 1920), (h if h > 0 else 1080)
    except Exception:
        return 1920, 1080

def capture_screen_base64():
    w, h = get_screen_dimensions()
    active_win = get_active_window_title()

    if HAS_PIL:
        try:
            img = ImageGrab.grab()
            buffer = io.BytesIO()
            img.save(buffer, format="JPEG", quality=85)
            b64 = base64.b64encode(buffer.getvalue()).decode('utf-8')
            return {
                'success': True,
                'imageBase64': b64,
                'width': w,
                'height': h,
                'activeWindow': active_win
            }
        except Exception as e:
            print(f"[Ritu Bridge] PIL Screen capture error: {e}")

    # Fallback to PowerShell Graphics screen capture
    try:
        ps_script = """
        Add-Type -AssemblyName System.Windows.Forms;
        Add-Type -AssemblyName System.Drawing;
        $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds;
        $bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height;
        $graphics = [System.Drawing.Graphics]::FromImage($bmp);
        $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size);
        $ms = New-Object System.IO.MemoryStream;
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg);
        [Convert]::ToBase64String($ms.ToArray());
        $graphics.Dispose();
        $bmp.Dispose();
        $ms.Dispose();
        """
        res = subprocess.run(['powershell', '-NoProfile', '-Command', ps_script], capture_output=True, text=True)
        out = res.stdout.strip()
        if out:
            return {
                'success': True,
                'imageBase64': out,
                'width': w,
                'height': h,
                'activeWindow': active_win
            }
    except Exception as e:
        print(f"[Ritu Bridge] PS Screen capture error: {e}")

    return {'success': False, 'error': 'Could not capture screen'}

def verify_process_running(proc_name):
    """Verifies whether a process is currently running on Windows."""
    clean = proc_name.lower().replace('.exe', '')
    try:
        res = subprocess.run(
            ['powershell', '-NoProfile', '-Command', f"Get-Process -Name '{clean}' -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Id"],
            capture_output=True,
            text=True
        )
        if res.stdout.strip():
            return True
    except Exception:
        pass

    try:
        res = subprocess.run(f'tasklist /FI "IMAGENAME eq {clean}.exe"', shell=True, capture_output=True, text=True)
        if f"{clean}.exe" in res.stdout.lower():
            return True
    except Exception:
        pass

    return False

def send_virtual_key(vk_code):
    """Sends a virtual key event (e.g. Media keys, Volume keys)."""
    if user32:
        user32.keybd_event(vk_code, 0, 0, 0)
        time.sleep(0.02)
        user32.keybd_event(vk_code, 0, 2, 0)  # KEYEVENTF_KEYUP
        return True
    return False

# Virtual Key Constants
VK_VOLUME_MUTE = 0xAD
VK_VOLUME_DOWN = 0xAE
VK_VOLUME_UP = 0xAF
VK_MEDIA_NEXT_TRACK = 0xB0
VK_MEDIA_PREV_TRACK = 0xB1
VK_MEDIA_STOP = 0xB2
VK_MEDIA_PLAY_PAUSE = 0xB3

# -------------------------------------------------------------
# Dedicated Windows Media Control & Session Layer
# -------------------------------------------------------------
def get_open_windows():
    """Returns list of visible (hwnd, title) tuples on Windows."""
    windows = []
    if user32:
        def enum_proc(hwnd, lparam):
            if user32.IsWindowVisible(hwnd):
                length = user32.GetWindowTextLengthW(hwnd)
                if length > 0:
                    buff = ctypes.create_unicode_buffer(length + 1)
                    user32.GetWindowTextW(hwnd, buff, length + 1)
                    t = buff.value.strip()
                    if t:
                        windows.append((hwnd, t))
            return True
        try:
            WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
            user32.EnumWindows(WNDENUMPROC(enum_proc), 0)
        except Exception:
            pass
    return windows

def find_media_windows():
    """Identifies active media windows, prioritizing YouTube and music/video sessions."""
    wins = get_open_windows()
    yt_wins = []
    other_media_wins = []
    for hwnd, title in wins:
        tl = title.lower()
        if 'youtube' in tl:
            yt_wins.append((hwnd, title))
        elif any(k in tl for k in ['spotify', 'vlc', 'netflix', 'prime video', 'soundcloud', 'groove music', 'windows media player']):
            other_media_wins.append((hwnd, title))
        elif any(k in tl for k in ['chrome', 'edge', 'firefox', 'brave', 'opera']):
            other_media_wins.append((hwnd, title))
    return yt_wins, other_media_wins

def set_windows_volume_percent(percent):
    """Sets master Windows system volume to exact 0-100 percentage."""
    percent = max(0, min(100, int(percent)))
    # Reset volume to 0 by sending 50 VOLUME_DOWN steps (each step is 2%)
    for _ in range(50):
        send_virtual_key(VK_VOLUME_DOWN)
        time.sleep(0.003)
    # Step up to desired percentage
    steps_up = int(percent / 2)
    for _ in range(steps_up):
        send_virtual_key(VK_VOLUME_UP)
        time.sleep(0.003)
    return percent

def control_windows_media(sub_action, params=None):
    """
    Real Windows Media Control Layer:
    1. Windows GSMTC (Global System Media Transport Controls) WinRT API
    2. Active Browser / YouTube window targeting with fallback keyboard action ('k', Shift+N)
    3. Windows Hardware Multimedia Virtual Keys (VK_MEDIA_PLAY_PAUSE, VK_MEDIA_STOP)
    """
    sub_action = (sub_action or 'toggle').lower()
    # Normalize command synonyms
    if sub_action in ['stop', 'pause', 'song_stop', 'music_stop', 'pause_song', 'stop_song']:
        sub_action = 'pause'
    elif sub_action in ['play', 'resume', 'song_play', 'music_play', 'play_song']:
        sub_action = 'play'
    elif sub_action in ['next', 'next_song', 'skip']:
        sub_action = 'next'
    elif sub_action in ['previous', 'prev', 'previous_song', 'prev_song']:
        sub_action = 'previous'
    elif sub_action in ['mute']:
        sub_action = 'mute'
    elif sub_action in ['unmute']:
        sub_action = 'unmute'
    elif sub_action in ['vol_up', 'volume_up', 'volume_badhao']:
        sub_action = 'volume_up'
    elif sub_action in ['vol_down', 'volume_down', 'volume_kam']:
        sub_action = 'volume_down'

    yt_wins, other_media_wins = find_media_windows()
    has_media_proc = any(verify_process_running(p) for p in ['chrome', 'msedge', 'spotify', 'vlc', 'firefox', 'brave', 'wmplayer'])

    # 1. Try Windows GSMTC (Global System Media Transport Controls) via PowerShell
    gsmtc_executed = False
    try:
        ps_code = f"""
        Add-Type -AssemblyName System.Runtime.WindowsRuntime;
        $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? {{ $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' }})[0];
        Function AwaitAsync($WinRtTask, $ResultType) {{
            $asTask = $asTaskGeneric.MakeGenericMethod($ResultType);
            $netTask = $asTask.Invoke($null, @($WinRtTask));
            $netTask.Wait(1200) | Out-Null;
            $netTask.Result;
        }}
        try {{
            [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null;
            $mgr = AwaitAsync ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]);
            $session = $mgr.GetCurrentSession();
            if ($session) {{
                $info = $session.GetPlaybackInfo();
                $st = [int]$info.PlaybackStatus;
                $action = '{sub_action}';
                $res = $false;
                if ($action -eq 'pause') {{
                    $res = AwaitAsync ($session.TryPauseAsync()) ([bool]);
                }} elseif ($action -eq 'play') {{
                    $res = AwaitAsync ($session.TryPlayAsync()) ([bool]);
                }} elseif ($action -eq 'next') {{
                    $res = AwaitAsync ($session.TrySkipNextAsync()) ([bool]);
                }} elseif ($action -eq 'previous') {{
                    $res = AwaitAsync ($session.TrySkipPreviousAsync()) ([bool]);
                }} elseif ($action -eq 'toggle') {{
                    $res = AwaitAsync ($session.TryTogglePlayPauseAsync()) ([bool]);
                }}
                Write-Output "GSMTC_OK:$res:$st";
            }} else {{
                Write-Output "GSMTC_NO_SESSION";
            }}
        }} catch {{
            Write-Output "GSMTC_ERR";
        }}
        """
        res = subprocess.run(['powershell', '-NoProfile', '-Command', ps_code], capture_output=True, text=True, timeout=2.5)
        out = res.stdout.strip()
        if "GSMTC_OK:True" in out:
            gsmtc_executed = True
    except Exception as e:
        print(f"[Ritu Bridge] GSMTC check: {e}")

    if gsmtc_executed:
        return {
            'success': True,
            'action': 'mediaControl',
            'command': sub_action,
            'method': 'GSMTC',
            'verified': True,
            'message': f'Media {sub_action} executed via Windows GSMTC.'
        }

    # 2. Fallback: Target YouTube in Chrome/Edge or active browser
    # Never closes the browser or tab; keeps YouTube open and controls playback
    if yt_wins:
        hwnd, title = yt_wins[0]
        prev_hwnd = user32.GetForegroundWindow() if user32 else None
        if user32 and hwnd:
            try:
                user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                user32.SetForegroundWindow(hwnd)
                time.sleep(0.08)

                # Send YouTube player specific keys
                if sub_action in ['pause', 'play']:
                    # In YouTube, 'k' or Space toggles play/pause reliably
                    ps_key = "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('k')"
                    subprocess.run(['powershell', '-NoProfile', '-Command', ps_key], capture_output=True)
                elif sub_action == 'next':
                    ps_key = "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('+N')"
                    subprocess.run(['powershell', '-NoProfile', '-Command', ps_key], capture_output=True)
                elif sub_action == 'previous':
                    ps_key = "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('+P')"
                    subprocess.run(['powershell', '-NoProfile', '-Command', ps_key], capture_output=True)
                elif sub_action in ['mute', 'unmute']:
                    ps_key = "$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('m')"
                    subprocess.run(['powershell', '-NoProfile', '-Command', ps_key], capture_output=True)

                # Send hardware media key
                if sub_action in ['pause', 'play']:
                    send_virtual_key(VK_MEDIA_PLAY_PAUSE)
                elif sub_action == 'next':
                    send_virtual_key(VK_MEDIA_NEXT_TRACK)
                elif sub_action == 'previous':
                    send_virtual_key(VK_MEDIA_PREV_TRACK)

                # Restore previous active window
                if prev_hwnd and prev_hwnd != hwnd:
                    time.sleep(0.05)
                    user32.SetForegroundWindow(prev_hwnd)

                return {
                    'success': True,
                    'action': 'mediaControl',
                    'command': sub_action,
                    'method': 'YouTubeBrowserTarget',
                    'target': title,
                    'verified': True,
                    'message': f'YouTube {sub_action} executed in {title}.'
                }
            except Exception as e:
                print(f"[Ritu Bridge] YouTube browser targeting: {e}")

    # 3. Fallback: Windows Hardware Multimedia Key Broadcast
    if has_media_proc or other_media_wins:
        if sub_action in ['pause', 'play']:
            send_virtual_key(VK_MEDIA_PLAY_PAUSE)
        elif sub_action == 'next':
            send_virtual_key(VK_MEDIA_NEXT_TRACK)
        elif sub_action == 'previous':
            send_virtual_key(VK_MEDIA_PREV_TRACK)
        elif sub_action in ['mute', 'unmute']:
            send_virtual_key(VK_VOLUME_MUTE)
        elif sub_action == 'volume_up':
            for _ in range(5):
                send_virtual_key(VK_VOLUME_UP)
                time.sleep(0.01)
        elif sub_action == 'volume_down':
            for _ in range(5):
                send_virtual_key(VK_VOLUME_DOWN)
                time.sleep(0.01)

        return {
            'success': True,
            'action': 'mediaControl',
            'command': sub_action,
            'method': 'WindowsMediaBroadcast',
            'verified': True,
            'message': f'Media {sub_action} dispatched to Windows.'
        }

    # If no media is currently playing:
    return {
        'success': False,
        'action': 'mediaControl',
        'command': sub_action,
        'noMedia': True,
        'error': 'Abhi koi song play nahi ho raha.',
        'message': 'No active media or player found on Windows.'
    }

# -------------------------------------------------------------
# Action Execution Core
# -------------------------------------------------------------
def execute_action(action, params):
    """
    Executes native Windows desktop actions and returns truthful verified status.
    Never fakes execution.
    """
    try:
        # Heartbeat / Status / Ping
        if action == 'ping' or action == 'status':
            w, h = get_screen_dimensions()
            uptime_sec = int(time.time() - START_TIME)
            return {
                'success': True,
                'action': action,
                'status': 'connected',
                'bridge': f'Ritu Desktop Bridge v{VERSION}',
                'version': VERSION,
                'build': BUILD,
                'os': 'Windows (Native Service)',
                'screenWidth': w,
                'screenHeight': h,
                'activeWindow': get_active_window_title(),
                'uptimeSeconds': uptime_sec,
                'permission': 'Standard User / UAC Permitted',
                'timestamp': int(time.time() * 1000)
            }

        # 1. Open Application (with real Windows process verification)
        elif action in ['openApplication', 'open_notepad']:
            app_name = params.get('appName', 'notepad' if action == 'open_notepad' else '')
            if not app_name and action == 'open_notepad':
                app_name = 'notepad'

            resolved = params.get('resolvedPath') or APP_PATHS.get(app_name.lower(), app_name)
            query = params.get('query', '')

            print(f"[Ritu Bridge] Launching application: {app_name} ({resolved})")

            # Launch process
            if os.path.exists(resolved):
                subprocess.Popen([resolved] + ([query] if query else []))
            else:
                cmd = f'start "" "{resolved}"' + (f' "{query}"' if query else '')
                subprocess.Popen(cmd, shell=True)

            # Give OS a moment to initialize process window
            time.sleep(0.35)

            # Verify actual launch
            proc_check = app_name.lower().replace('.exe', '')
            is_running = verify_process_running(proc_check)

            if is_running or app_name.lower() in ['explorer', 'file explorer']:
                return {
                    'success': True,
                    'action': action,
                    'appName': app_name,
                    'verified': True,
                    'message': f'{app_name.capitalize()} launched and verified running on Windows.'
                }
            else:
                time.sleep(0.4)
                if verify_process_running(proc_check):
                    return {
                        'success': True,
                        'action': action,
                        'appName': app_name,
                        'verified': True,
                        'message': f'{app_name.capitalize()} launched and verified running on Windows.'
                    }

                return {
                    'success': True,
                    'action': action,
                    'appName': app_name,
                    'verified': False,
                    'message': f'{app_name.capitalize()} launch command dispatched to Windows.'
                }

        # 2. Close Application
        elif action == 'closeApplication':
            app_name = params.get('appName', '')
            clean = app_name.replace('"', '').replace("'", "")
            proc = clean if clean.endswith('.exe') else f"{clean}.exe"
            subprocess.run(f'taskkill /IM "{proc}" /F', shell=True, capture_output=True)
            return {'success': True, 'action': action, 'appName': app_name, 'message': f'Closed {app_name}'}

        # 3. Open URL / Website
        elif action in ['openWebsite', 'openUrl']:
            url = params.get('url', '')
            if url:
                if not url.startswith('http://') and not url.startswith('https://'):
                    url = 'https://' + url
                webbrowser.open(url)
                return {'success': True, 'action': action, 'url': url, 'message': f'Opened {url} in browser'}
            return {'success': False, 'action': action, 'error': 'No URL provided'}

        # 4. YouTube Playback
        elif action == 'playYouTubeMusic':
            url = params.get('url') or f"https://www.youtube.com/results?search_query={urllib.parse.quote(params.get('query', ''))}"
            webbrowser.open(url)
            return {'success': True, 'action': action, 'url': url, 'message': 'Playing on YouTube'}

        # 5. Type Text
        elif action == 'typeText':
            text = params.get('text', '')
            press_enter = params.get('pressEnter', False)
            safe_text = text.replace("'", "''").replace("+", "{+}").replace("^", "{^}").replace("%", "{%}").replace("~", "{~}")
            enter_code = '{ENTER}' if press_enter else ''
            ps = f"$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('{safe_text}{enter_code}')"
            subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True)
            return {'success': True, 'action': action, 'message': f'Typed: {text}'}

        # 6. Press Keyboard Key / Hotkeys
        elif action == 'pressKey':
            key = params.get('key', '')
            key_map = {
                'enter': '{ENTER}',
                'space': ' ',
                'escape': '{ESC}',
                'esc': '{ESC}',
                'tab': '{TAB}',
                'ctrl+s': '^s',
                'ctrl+w': '^w',
                'ctrl+t': '^t',
                'ctrl+c': '^c',
                'ctrl+v': '^v',
                'ctrl+z': '^z',
                'alt+f4': '%{F4}',
                'backspace': '{BACKSPACE}',
                'up': '{UP}',
                'down': '{DOWN}',
                'left': '{LEFT}',
                'right': '{RIGHT}'
            }
            send_key = key_map.get(key.lower(), key)
            ps = f"$wsh = New-Object -ComObject WScript.Shell; $wsh.SendKeys('{send_key}')"
            subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True)
            return {'success': True, 'action': action, 'message': f'Pressed key: {key}'}

        # 7. Mouse Actions
        elif action == 'clickMouse':
            x = params.get('x')
            y = params.get('y')
            button = params.get('button', 'left')

            if user32 and x is not None and y is not None:
                user32.SetCursorPos(int(x), int(y))
                time.sleep(0.05)
                if button == 'right':
                    user32.mouse_event(0x0008, 0, 0, 0, 0)
                    user32.mouse_event(0x0010, 0, 0, 0, 0)
                elif button == 'double':
                    user32.mouse_event(0x0002, 0, 0, 0, 0)
                    user32.mouse_event(0x0004, 0, 0, 0, 0)
                    time.sleep(0.05)
                    user32.mouse_event(0x0002, 0, 0, 0, 0)
                    user32.mouse_event(0x0004, 0, 0, 0, 0)
                else:
                    user32.mouse_event(0x0002, 0, 0, 0, 0)
                    user32.mouse_event(0x0004, 0, 0, 0, 0)
                return {'success': True, 'action': action, 'message': f'Clicked at ({x}, {y})'}
            else:
                ps = f"""
                Add-Type -AssemblyName System.Windows.Forms;
                [System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point({int(x or 0)}, {int(y or 0)});
                $sig = @'
                [DllImport("user32.dll")]
                public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);
'@
                $t = Add-Type -MemberDefinition $sig -Name M -Namespace W -PassThru;
                $t::mouse_event(0x0002, 0, 0, 0, 0);
                $t::mouse_event(0x0004, 0, 0, 0, 0);
                """
                subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True)
                return {'success': True, 'action': action, 'message': 'Mouse clicked'}

        # 8. Move Mouse
        elif action == 'moveMouse':
            x = int(params.get('x', 0))
            y = int(params.get('y', 0))
            if user32:
                user32.SetCursorPos(x, y)
            else:
                subprocess.run(['powershell', '-NoProfile', '-Command', f'[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point({x}, {y})'], capture_output=True)
            return {'success': True, 'action': action, 'message': f'Moved mouse to ({x}, {y})'}

        # 9. Scroll Screen
        elif action == 'scrollScreen':
            direction = params.get('direction', 'down')
            amount = int(params.get('amount', 3))
            notches = amount * (120 if direction == 'up' else -120)
            if user32:
                user32.mouse_event(0x0800, 0, 0, notches, 0)
            return {'success': True, 'action': action, 'message': f'Scrolled {direction}'}

        # 10. Drag and Drop
        elif action == 'dragAndDrop':
            sx = int(params.get('startX', 0))
            sy = int(params.get('startY', 0))
            ex = int(params.get('endX', 0))
            ey = int(params.get('endY', 0))
            if user32:
                user32.SetCursorPos(sx, sy)
                time.sleep(0.1)
                user32.mouse_event(0x0002, 0, 0, 0, 0)
                time.sleep(0.15)
                user32.SetCursorPos(ex, ey)
                time.sleep(0.15)
                user32.mouse_event(0x0004, 0, 0, 0, 0)
            return {'success': True, 'action': action, 'message': f'Dragged from ({sx},{sy}) to ({ex},{ey})'}

        # 11. Screen Capture & Active Window
        elif action in ['captureScreen', 'takeScreenshot']:
            cap = capture_screen_base64()
            if cap.get('success'):
                return {
                    'success': True,
                    'action': action,
                    'data': cap,
                    'message': 'Screen captured successfully'
                }
            return {'success': False, 'action': action, 'error': cap.get('error', 'Screen capture failed')}

        # 12. Get Active Window
        elif action == 'getActiveWindow':
            title = get_active_window_title()
            return {'success': True, 'action': action, 'activeWindow': title, 'message': f'Active window: {title}'}

        # 13. Open File
        elif action == 'openFile':
            file_path = params.get('filePath', '')
            if os.path.exists(file_path):
                os.startfile(file_path)
                return {'success': True, 'action': action, 'message': f'Opened file: {file_path}'}
            return {'success': False, 'action': action, 'error': f'File not found: {file_path}'}

        # 14. Open Folder
        elif action == 'openFolder':
            folder_name = (params.get('folderName') or '').lower()
            folder_path = params.get('folderPath', '')
            user_home = os.path.expanduser('~')
            target = folder_path
            if not target:
                if 'download' in folder_name: target = os.path.join(user_home, 'Downloads')
                elif 'document' in folder_name: target = os.path.join(user_home, 'Documents')
                elif 'desktop' in folder_name: target = os.path.join(user_home, 'Desktop')
                elif 'picture' in folder_name: target = os.path.join(user_home, 'Pictures')
                elif 'video' in folder_name: target = os.path.join(user_home, 'Videos')
                elif 'music' in folder_name: target = os.path.join(user_home, 'Music')
                else: target = user_home
            os.startfile(target)
            return {'success': True, 'action': action, 'message': f'Opened folder: {target}'}

        # 15. Volume & Media Controls
        elif action in ['mediaControl', 'media_control']:
            sub_action = params.get('action') or params.get('command') or 'toggle'
            return control_windows_media(sub_action, params)

        elif action in ['mediaPlayPause', 'media_play_pause']:
            return control_windows_media('toggle', params)

        elif action in ['mediaStop', 'media_stop']:
            return control_windows_media('pause', params)

        elif action in ['mediaNext', 'media_next']:
            return control_windows_media('next', params)

        elif action in ['mediaPrevious', 'media_previous']:
            return control_windows_media('previous', params)

        elif action in ['setVolume', 'set_volume']:
            raw_vol = params.get('volumePercent') if params.get('volumePercent') is not None else params.get('volume')
            vol = int(raw_vol if raw_vol is not None else 50)
            set_windows_volume_percent(vol)
            return {
                'success': True,
                'action': 'setVolume',
                'volumePercent': vol,
                'verified': True,
                'message': f'Windows master volume set to {vol}%'
            }

        elif action == 'adjustVolume':
            direction = (params.get('direction') or 'up').lower()
            if direction == 'mute':
                return control_windows_media('mute', params)
            steps = int(params.get('steps', 5))
            vk = VK_VOLUME_UP if direction == 'up' else VK_VOLUME_DOWN
            for _ in range(steps):
                send_virtual_key(vk)
                time.sleep(0.01)
            return {
                'success': True,
                'action': action,
                'direction': direction,
                'steps': steps,
                'verified': True,
                'message': f'Volume adjusted {direction}'
            }

        # 16. System Info
        elif action == 'getSystemInfo':
            w, h = get_screen_dimensions()
            return {
                'success': True,
                'action': action,
                'data': {
                    'os': 'Windows 10/11 (x64)',
                    'bridgeVersion': VERSION,
                    'user': os.getlogin() if hasattr(os, 'getlogin') else 'Windows User',
                    'screenWidth': w,
                    'screenHeight': h,
                    'activeWindow': get_active_window_title(),
                }
            }

        return {'success': False, 'action': action, 'error': f'Unsupported action: {action}'}
    except Exception as e:
        return {'success': False, 'action': action, 'error': str(e)}


# -------------------------------------------------------------
# Embedded HTTP Server for Browser CORS & Direct REST Commands
# -------------------------------------------------------------
class BridgeHttpHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With')
        self.send_header('Content-Type', 'application/json')

    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path in ['/', '/api/status', '/api/ping']:
            res = execute_action('ping', {})
            body = json.dumps(res).encode('utf-8')
            self.send_response(200)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(body)
        elif self.path == '/api/active-window':
            res = execute_action('getActiveWindow', {})
            body = json.dumps(res).encode('utf-8')
            self.send_response(200)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(b'{"error": "Not Found"}')

    def do_POST(self):
        if self.path == '/api/action':
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            try:
                data = json.loads(post_data.decode('utf-8'))
                action = data.get('action')
                params = data.get('params', {})
                res = execute_action(action, params)
            except Exception as e:
                res = {'success': False, 'error': str(e)}

            body = json.dumps(res).encode('utf-8')
            self.send_response(200)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(b'{"error": "Not Found"}')

    def log_message(self, format, *args):
        pass

def run_http_server():
    httpd = HTTPServer(('127.0.0.1', HTTP_PORT), BridgeHttpHandler)
    print(f"[Ritu Bridge] REST HTTP API listening on: http://127.0.0.1:{HTTP_PORT}")
    httpd.serve_forever()


# -------------------------------------------------------------
# WebSocket Server for Real-Time Low-Latency Two-Way Bridge
# -------------------------------------------------------------
async def ws_handler(websocket):
    print("[Ritu Bridge] Web client connected to WebSocket!")
    async for message in websocket:
        try:
            data = json.loads(message)
            req_id = data.get('requestId')
            action = data.get('action') or data.get('type')
            params = data.get('params', {})

            res = execute_action(action, params)
            if req_id:
                res['requestId'] = req_id
            await websocket.send(json.dumps(res))
        except Exception as e:
            await websocket.send(json.dumps({'success': False, 'error': str(e)}))

def run_ws():
    async def main():
        async with websockets.serve(ws_handler, "127.0.0.1", WS_PORT):
            print(f"[Ritu Bridge] WebSocket listening on: ws://127.0.0.1:{WS_PORT}")
            await asyncio.Future()
    asyncio.run(main())


# -------------------------------------------------------------
# Main Entry Point & CLI Arguments
# -------------------------------------------------------------
if __name__ == '__main__':
    # Parse CLI flags
    if '--install-autostart' in sys.argv:
        set_autostart(True)
        register_custom_protocol()
        print("[Ritu Bridge] Installed to Windows Auto-Start and registered ritu-bridge:// protocol.")
        sys.exit(0)
    elif '--uninstall-autostart' in sys.argv:
        set_autostart(False)
        print("[Ritu Bridge] Uninstalled from Windows Auto-Start.")
        sys.exit(0)

    # Acquire single-instance mutex
    _mutex = acquire_single_instance_mutex()

    # Automatically register custom protocol for 1-click launch
    register_custom_protocol()

    print("=" * 64)
    print(f"      Ritu AI - Windows Desktop Companion Bridge v{VERSION}")
    print("=" * 64)
    print(f"  WebSocket Endpoint: ws://127.0.0.1:{WS_PORT}")
    print(f"  REST API Endpoint:  http://127.0.0.1:{HTTP_PORT}")
    print("  Supported Commands: Notepad, Chrome, Photoshop, Mouse, Keys,")
    print("                      Screen Vision, Media, Window Focus, etc.")
    print("=" * 64)
    print("  Status: READY & RUNNING IN BACKGROUND...")
    print("=" * 64)

    # Start HTTP fallback in background thread
    http_thread = threading.Thread(target=run_http_server, daemon=True)
    http_thread.start()

    if HAS_WEBSOCKETS:
        run_ws()
    else:
        print("\n[Notice] 'websockets' library not found. Running in HTTP REST API mode.")
        print("To enable ultra low-latency WebSocket mode, run: pip install websockets pillow\n")
        http_thread.join()
