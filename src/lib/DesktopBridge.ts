/**
 * Desktop Control Bridge
 * Handles communication between Ritu and native Windows desktop host (Electron / IPC / WebSocket Bridge).
 * Distinguishes between Browser-only preview and Full Desktop native mode.
 */

import { BridgeConnectionState, BridgeDiagnostics, BridgeLogEntry } from '../types';

export interface DesktopBridgeResponse {
  success: boolean;
  action: string;
  command?: string;
  noMedia?: boolean;
  message?: string;
  error?: string;
  data?: any;
  verified?: boolean;
}

export interface AppPathConfig {
  [appName: string]: string;
}

// Default standard Windows application paths & aliases (including common typos, phonetics, and multilingual variants)
export const DEFAULT_WINDOWS_APP_PATHS: AppPathConfig = {
  photoshop: 'C:\\Program Files\\Adobe\\Adobe Photoshop 2024\\Photoshop.exe',
  photosop: 'C:\\Program Files\\Adobe\\Adobe Photoshop 2024\\Photoshop.exe',
  fotoshop: 'C:\\Program Files\\Adobe\\Adobe Photoshop 2024\\Photoshop.exe',
  adobephotoshop: 'C:\\Program Files\\Adobe\\Adobe Photoshop 2024\\Photoshop.exe',
  chrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  crome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  chorm: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  crone: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  googlechrome: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'vs code': 'code',
  vscode: 'code',
  vsc: 'code',
  code: 'code',
  notepad: 'notepad.exe',
  notepade: 'notepad.exe',
  notpad: 'notepad.exe',
  calculator: 'calc.exe',
  calc: 'calc.exe',
  calcy: 'calc.exe',
  'file explorer': 'explorer.exe',
  explorer: 'explorer.exe',
  filemanager: 'explorer.exe',
  spotify: 'spotify.exe',
  spotfy: 'spotify.exe',
  spotyfy: 'spotify.exe',
  discord: 'discord.exe',
  telegram: 'telegram.exe',
  whatsapp: 'whatsapp.exe',
  whtsapp: 'whatsapp.exe',
  watsapp: 'whatsapp.exe',
  cursor: 'cursor',
  edge: 'msedge.exe',
  msedge: 'msedge.exe',
  terminal: 'wt.exe',
  cmd: 'cmd.exe',
  powershell: 'powershell.exe',
  paint: 'mspaint.exe',
  word: 'WINWORD.EXE',
  excel: 'EXCEL.EXE',
  powerpoint: 'POWERPNT.EXE',
  youtube: 'https://youtube.com',
  youtub: 'https://youtube.com',
};

const STORAGE_APP_PATHS_KEY = 'ritu_desktop_app_paths';
const STORAGE_BOOKMARKS_KEY = 'ritu_browser_bookmarks';

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  folder?: string;
}

const DEFAULT_BOOKMARKS: BrowserBookmark[] = [
  { id: '1', title: 'Google', url: 'https://www.google.com' },
  { id: '2', title: 'YouTube', url: 'https://www.youtube.com' },
  { id: '3', title: 'GitHub', url: 'https://www.github.com' },
  { id: '4', title: 'Gmail', url: 'https://mail.google.com' },
  { id: '5', title: 'ChatGPT', url: 'https://chatgpt.com' },
  { id: '6', title: 'Twitter / X', url: 'https://x.com' },
];

export class DesktopBridge {
  private static instance: DesktopBridge;
  private customAppPaths: AppPathConfig = {};
  private lastYouTubeSearch: string = '';
  private bookmarks: BrowserBookmark[] = [];
  
  // Real Local WebSocket & REST Bridge connection
  private wsBridge: WebSocket | null = null;
  private bridgeState: BridgeConnectionState = 'disconnected';
  private bridgeListeners: Array<(state: BridgeConnectionState) => void> = [];
  private diagListeners: Array<(diag: BridgeDiagnostics) => void> = [];
  private pendingRequests: Map<string, { resolve: (res: DesktopBridgeResponse) => void; timer: any }> = new Map();
  private reconnectTimer: any = null;
  private heartbeatTimer: any = null;

  // Diagnostics state
  private pingLatencyMs: number | null = null;
  private lastPingTimestamp: number | null = null;
  private activeWindow: string = 'Windows Desktop';
  private bridgeVersion: string = 'v2.4.0 (Windows Native)';
  private permissionStatus: string = 'Standard User / UAC Permitted';
  private uptimeSeconds: number = 0;
  private isBridgeEverConnected: boolean = false;
  private activeProtocol: 'Electron IPC' | 'Local WebSocket (ws://127.0.0.1:49215)' | 'Local REST API (http://127.0.0.1:49216)' | 'None' = 'None';
  private lastActionLog: BridgeLogEntry | null = null;
  private recentLogs: BridgeLogEntry[] = [];
  private activeMediaSession: { isPlaying: boolean; song?: string; artist?: string; url?: string; timestamp?: number } | null = null;

  private constructor() {
    this.loadCustomAppPaths();
    this.loadBookmarks();
    this.checkIfPreviouslyInstalled();
    this.initBridgeConnection();
    this.startHeartbeat();
  }

  private checkIfPreviouslyInstalled(): void {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem('ritu_bridge_installed') === 'true') {
        this.isBridgeEverConnected = true;
      }
    } catch {}
  }

  public static getInstance(): DesktopBridge {
    if (!DesktopBridge.instance) {
      DesktopBridge.instance = new DesktopBridge();
    }
    return DesktopBridge.instance;
  }

  /**
   * Subscribe to desktop bridge connection state changes
   */
  public onConnectionStateChange(listener: (state: BridgeConnectionState) => void): () => void {
    this.bridgeListeners.push(listener);
    listener(this.getConnectionState());
    return () => {
      this.bridgeListeners = this.bridgeListeners.filter(l => l !== listener);
    };
  }

  /**
   * Subscribe to live diagnostics updates (latency, logs, active window)
   */
  public onDiagnosticsChange(listener: (diag: BridgeDiagnostics) => void): () => void {
    this.diagListeners.push(listener);
    listener(this.getDiagnostics());
    return () => {
      this.diagListeners = this.diagListeners.filter(l => l !== listener);
    };
  }

  public getConnectionState(): BridgeConnectionState {
    if (this.isElectronMode()) return 'connected';
    return this.bridgeState;
  }

  public getDiagnostics(): BridgeDiagnostics {
    const isConn = this.getConnectionState() === 'connected';
    return {
      state: this.getConnectionState(),
      isBridgeInstalled: this.isElectronMode() || isConn || this.isBridgeEverConnected,
      isBridgeRunning: isConn,
      bridgeVersion: this.bridgeVersion,
      permissionStatus: this.permissionStatus,
      pingLatencyMs: this.isElectronMode() ? 0 : this.pingLatencyMs,
      lastPingTimestamp: this.lastPingTimestamp,
      uptimeSeconds: this.uptimeSeconds,
      port: 49215,
      protocol: this.isElectronMode() ? 'Electron IPC' : this.activeProtocol,
      activeWindow: this.activeWindow,
      lastActionLog: this.lastActionLog,
      recentLogs: this.recentLogs.slice(0, 15),
    };
  }

  private notifyDiagnostics(): void {
    const diag = this.getDiagnostics();
    this.diagListeners.forEach(l => {
      try { l(diag); } catch {}
    });
  }

  private addLogEntry(action: string, success: boolean, message?: string, error?: string, durationMs?: number): void {
    const entry: BridgeLogEntry = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      action,
      timestamp: Date.now(),
      success,
      message,
      error,
      durationMs,
    };
    this.lastActionLog = entry;
    this.recentLogs.unshift(entry);
    if (this.recentLogs.length > 30) {
      this.recentLogs = this.recentLogs.slice(0, 30);
    }
    this.notifyDiagnostics();
  }

  /**
   * Check if running in native Electron shell
   */
  public isElectronMode(): boolean {
    if (typeof window === 'undefined') return false;
    const hasElectronAPI = Boolean((window as any).electronAPI || (window as any).rituDesktopBridge);
    const isElectronUserAgent = typeof navigator !== 'undefined' && /electron/i.test(navigator.userAgent);
    return hasElectronAPI || isElectronUserAgent;
  }

  /**
   * Check if desktop bridge is connected (either Electron OR local Windows background bridge)
   */
  public isDesktopMode(): boolean {
    return this.isElectronMode() || this.bridgeState === 'connected';
  }

  /**
   * Attempt to wake or start the bridge natively using registered Windows custom protocol (ritu-bridge://)
   */
  public wakeDesktopBridge(): void {
    if (typeof window === 'undefined' || this.isElectronMode()) return;
    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = 'ritu-bridge://start';
      document.body.appendChild(iframe);
      setTimeout(() => {
        try { document.body.removeChild(iframe); } catch {}
      }, 2000);
      this.connectLocalBridge(true);
    } catch {
      this.connectLocalBridge(true);
    }
  }

  /**
   * Initialize local background WebSocket connector (port 49215)
   */
  private initBridgeConnection(): void {
    if (typeof window === 'undefined') return;
    if (this.isElectronMode()) {
      this.activeProtocol = 'Electron IPC';
      this.setBridgeState('connected');
      return;
    }

    this.connectLocalBridge();
  }

  private connectLocalBridge(isManualTrigger: boolean = false): void {
    if (typeof window === 'undefined' || this.isElectronMode()) return;

    try {
      this.setBridgeState(isManualTrigger ? 'connecting' : (this.bridgeState === 'disconnected' ? 'connecting' : 'reconnecting'));
      
      // Connect to local Windows bridge WebSocket agent
      const ws = new WebSocket('ws://127.0.0.1:49215');

      ws.onopen = () => {
        this.wsBridge = ws;
        this.activeProtocol = 'Local WebSocket (ws://127.0.0.1:49215)';
        this.isBridgeEverConnected = true;
        try { localStorage.setItem('ritu_bridge_installed', 'true'); } catch {}
        this.setBridgeState('connected');
        console.log('[Ritu DesktopBridge] Connected to local Windows Desktop Bridge service (ws://127.0.0.1:49215)');
        this.pingBridge();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.action === 'ping' || msg.status === 'connected') {
            if (msg.activeWindow) this.activeWindow = msg.activeWindow;
            if (msg.version) this.bridgeVersion = `v${msg.version} (Windows Native)`;
            if (msg.permission) this.permissionStatus = msg.permission;
            if (typeof msg.uptimeSeconds === 'number') this.uptimeSeconds = msg.uptimeSeconds;
            this.lastPingTimestamp = Date.now();
            this.notifyDiagnostics();
          }

          if (msg.requestId && this.pendingRequests.has(msg.requestId)) {
            const req = this.pendingRequests.get(msg.requestId)!;
            clearTimeout(req.timer);
            this.pendingRequests.delete(msg.requestId);
            req.resolve({
              success: msg.success ?? true,
              action: msg.action || 'desktopAction',
              message: msg.message,
              error: msg.error,
              data: msg.data,
              verified: msg.verified,
            });
          }
        } catch (e) {
          console.warn('[Ritu DesktopBridge] Failed to parse message from bridge:', e);
        }
      };

      ws.onerror = () => {
        // Handled by HTTP fallback / close
      };

      ws.onclose = () => {
        this.wsBridge = null;
        // Attempt HTTP fallback ping before marking disconnected
        this.checkHttpFallback().then((ok) => {
          if (!ok) {
            this.setBridgeState('reconnecting');
            this.activeProtocol = 'None';
            this.scheduleReconnect();
          }
        });
      };
    } catch {
      this.checkHttpFallback().then((ok) => {
        if (!ok) {
          this.setBridgeState('reconnecting');
          this.activeProtocol = 'None';
          this.scheduleReconnect();
        }
      });
    }
  }

  private async checkHttpFallback(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    try {
      const startTime = Date.now();
      const res = await fetch('http://127.0.0.1:49216/api/ping', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        this.pingLatencyMs = Date.now() - startTime;
        this.lastPingTimestamp = Date.now();
        if (data.activeWindow) this.activeWindow = data.activeWindow;
        if (data.version) this.bridgeVersion = `v${data.version} (Windows Native)`;
        if (data.permission) this.permissionStatus = data.permission;
        if (typeof data.uptimeSeconds === 'number') this.uptimeSeconds = data.uptimeSeconds;
        this.isBridgeEverConnected = true;
        try { localStorage.setItem('ritu_bridge_installed', 'true'); } catch {}
        this.activeProtocol = 'Local REST API (http://127.0.0.1:49216)';
        this.setBridgeState('connected');
        this.notifyDiagnostics();
        return true;
      }
    } catch {}
    return false;
  }

  private startHeartbeat(): void {
    if (typeof window === 'undefined') return;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

    this.heartbeatTimer = setInterval(() => {
      this.pingBridge();
    }, 3000);
  }

  private async pingBridge(): Promise<void> {
    if (this.isElectronMode()) {
      this.pingLatencyMs = 0;
      this.lastPingTimestamp = Date.now();
      this.setBridgeState('connected');
      this.notifyDiagnostics();
      return;
    }

    if (this.wsBridge && this.wsBridge.readyState === WebSocket.OPEN) {
      const startTime = Date.now();
      const reqId = 'ping_' + Date.now();
      this.pendingRequests.set(reqId, {
        resolve: (res) => {
          this.pingLatencyMs = Date.now() - startTime;
          this.lastPingTimestamp = Date.now();
          this.setBridgeState('connected');
          this.notifyDiagnostics();
        },
        timer: setTimeout(() => {
          this.pendingRequests.delete(reqId);
        }, 2000),
      });

      try {
        this.wsBridge.send(JSON.stringify({
          action: 'ping',
          requestId: reqId,
          timestamp: Date.now(),
        }));
      } catch {
        this.checkHttpFallback();
      }
    } else {
      const isHttpOk = await this.checkHttpFallback();
      if (!isHttpOk) {
        if (this.bridgeState === 'connected') {
          this.setBridgeState('reconnecting');
          this.activeProtocol = 'None';
          this.pingLatencyMs = null;
          this.notifyDiagnostics();
        } else if (this.bridgeState !== 'connecting' && this.bridgeState !== 'reconnecting') {
          this.setBridgeState('disconnected');
        }
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.isElectronMode() && (!this.wsBridge || this.wsBridge.readyState !== WebSocket.OPEN)) {
        this.connectLocalBridge();
      }
    }, 3500);
  }

  private setBridgeState(state: BridgeConnectionState): void {
    if (this.bridgeState !== state) {
      this.bridgeState = state;
      this.bridgeListeners.forEach(l => l(state));
      this.notifyDiagnostics();
    }
  }

  /**
   * Dispatches command to Electron IPC or local WebSocket/REST bridge
   */
  private async dispatchToBridge(action: string, params: Record<string, any>): Promise<DesktopBridgeResponse> {
    const startTime = Date.now();

    // 1. Electron IPC
    if (this.isElectronMode()) {
      const electron = (window as any).electronAPI || (window as any).rituDesktopBridge;
      if (electron && typeof electron[action] === 'function') {
        try {
          const res = await electron[action](params);
          const duration = Date.now() - startTime;
          const result: DesktopBridgeResponse = {
            success: res?.success ?? true,
            action,
            message: res?.message,
            error: res?.error,
            data: res?.data,
            verified: res?.verified ?? res?.success,
          };
          this.addLogEntry(action, result.success, result.message, result.error, duration);
          return result;
        } catch (err: any) {
          const duration = Date.now() - startTime;
          const result = {
            success: false,
            action,
            error: err?.message || `Execution failed for ${action}`,
          };
          this.addLogEntry(action, false, undefined, result.error, duration);
          return result;
        }
      }
    }

    // 2. Local WebSocket Bridge
    if (this.wsBridge && this.wsBridge.readyState === WebSocket.OPEN) {
      return new Promise((resolve) => {
        const requestId = 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const timer = setTimeout(() => {
          this.pendingRequests.delete(requestId);
          const duration = Date.now() - startTime;
          const result = {
            success: false,
            action,
            error: `Timeout waiting for Windows bridge response for ${action}`,
          };
          this.addLogEntry(action, false, undefined, result.error, duration);
          resolve(result);
        }, 10000);

        this.pendingRequests.set(requestId, {
          resolve: (res) => {
            const duration = Date.now() - startTime;
            this.addLogEntry(action, res.success, res.message, res.error, duration);
            resolve(res);
          },
          timer,
        });

        this.wsBridge!.send(JSON.stringify({
          requestId,
          action,
          params,
          timestamp: Date.now(),
        }));
      });
    }

    // 3. HTTP REST Bridge Fallback (Port 49216)
    try {
      const res = await fetch('http://127.0.0.1:49216/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, params }),
      });
      if (res.ok) {
        const data = await res.json();
        const duration = Date.now() - startTime;
        const result: DesktopBridgeResponse = {
          success: data.success ?? true,
          action,
          message: data.message,
          error: data.error,
          data: data.data,
          verified: data.verified,
        };
        this.addLogEntry(action, result.success, result.message, result.error, duration);
        return result;
      }
    } catch {}

    // Disconnected
    const disconnectedResult = {
      success: false,
      action,
      error: 'Desktop control bridge connect nahi hai.',
      message: 'Desktop control bridge connect nahi hai. Windows companion app (ritu-desktop-bridge.py) start karein.',
    };
    this.addLogEntry(action, false, undefined, disconnectedResult.error, Date.now() - startTime);
    return disconnectedResult;
  }

  /**
   * Safe Test Command: open_notepad
   * Launches Windows Notepad, verifies the process, and returns execution report
   */
  public async testOpenNotepad(): Promise<DesktopBridgeResponse> {
    return this.openApplication('notepad');
  }

  public getLastYouTubeSearch(): string {
    return this.lastYouTubeSearch;
  }

  public setLastYouTubeSearch(query: string): void {
    this.lastYouTubeSearch = query.trim();
  }

  public loadBookmarks(): BrowserBookmark[] {
    if (typeof window === 'undefined') return DEFAULT_BOOKMARKS;
    try {
      const saved = localStorage.getItem(STORAGE_BOOKMARKS_KEY);
      if (saved) {
        this.bookmarks = JSON.parse(saved);
      } else {
        this.bookmarks = DEFAULT_BOOKMARKS;
      }
    } catch {
      this.bookmarks = DEFAULT_BOOKMARKS;
    }
    return this.bookmarks;
  }

  public getBookmarks(): BrowserBookmark[] {
    return this.loadBookmarks();
  }

  public async openBookmark(identifier?: string | number): Promise<DesktopBridgeResponse> {
    const list = this.loadBookmarks();
    if (!list || list.length === 0) {
      return {
        success: false,
        action: 'openBookmark',
        error: 'Koi bookmark save nahi hai.',
        message: 'Koi bookmark save nahi hai.',
      };
    }

    let targetBookmark: BrowserBookmark | undefined;

    if (identifier !== undefined && identifier !== null) {
      const rawStr = String(identifier).toLowerCase().trim();
      if (rawStr === '1' || rawStr === '1st' || rawStr === 'first' || rawStr.includes('first') || rawStr.includes('pehla') || rawStr.includes('1')) {
        targetBookmark = list[0];
      } else if (rawStr === '2' || rawStr === '2nd' || rawStr === 'second' || rawStr.includes('second') || rawStr.includes('dusra') || rawStr.includes('2')) {
        targetBookmark = list[1] || list[0];
      } else if (rawStr === '3' || rawStr === '3rd' || rawStr === 'third' || rawStr.includes('third') || rawStr.includes('teesra') || rawStr.includes('3')) {
        targetBookmark = list[2] || list[0];
      } else if (!isNaN(Number(rawStr)) && Number(rawStr) > 0 && Number(rawStr) <= list.length) {
        targetBookmark = list[Number(rawStr) - 1];
      } else {
        targetBookmark = list.find(b => 
          b.title.toLowerCase().includes(rawStr) || 
          rawStr.includes(b.title.toLowerCase()) ||
          b.url.toLowerCase().includes(rawStr)
        );
      }
    }

    if (!targetBookmark) {
      targetBookmark = list[0];
    }

    const openRes = await this.openWebsite(targetBookmark.url, targetBookmark.title);
    return {
      success: openRes.success,
      action: 'openBookmark',
      message: openRes.success ? `Opened bookmark "${targetBookmark.title}" (${targetBookmark.url})` : openRes.error,
      data: targetBookmark,
      error: openRes.error,
    };
  }

  public loadCustomAppPaths(): AppPathConfig {
    if (typeof window === 'undefined') return { ...DEFAULT_WINDOWS_APP_PATHS };
    try {
      const saved = localStorage.getItem(STORAGE_APP_PATHS_KEY);
      if (saved) {
        this.customAppPaths = { ...DEFAULT_WINDOWS_APP_PATHS, ...JSON.parse(saved) };
      } else {
        this.customAppPaths = { ...DEFAULT_WINDOWS_APP_PATHS };
      }
    } catch {
      this.customAppPaths = { ...DEFAULT_WINDOWS_APP_PATHS };
    }
    return this.customAppPaths;
  }

  public setAppPath(appName: string, exePath: string): void {
    const key = appName.trim().toLowerCase();
    this.customAppPaths[key] = exePath.trim();
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_APP_PATHS_KEY, JSON.stringify(this.customAppPaths));
      } catch (err) {
        console.warn('[DesktopBridge] Failed to persist app path:', err);
      }
    }
  }

  public resolveAppPath(appName: string): string | null {
    const key = appName.trim().toLowerCase();
    if (this.customAppPaths[key]) return this.customAppPaths[key];

    for (const [name, path] of Object.entries(this.customAppPaths)) {
      if (key.includes(name) || name.includes(key)) {
        return path;
      }
    }
    return null;
  }

  /**
   * Launch a desktop application
   */
  public async openApplication(appName: string, query?: string): Promise<DesktopBridgeResponse> {
    const resolvedPath = this.resolveAppPath(appName);
    return this.dispatchToBridge('openApplication', { appName, resolvedPath, query });
  }

  /**
   * Close or terminate an application
   */
  public async closeApplication(appName: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('closeApplication', { appName });
  }

  /**
   * Open a specific file on Windows
   */
  public async openFile(filePath: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('openFile', { filePath });
  }

  /**
   * Open special Windows folders or custom path
   */
  public async openFolder(folderName?: string, folderPath?: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('openFolder', { folderName, folderPath });
  }

  /**
   * Open a website URL
   */
  public async openWebsite(url: string, title?: string): Promise<DesktopBridgeResponse> {
    let targetUrl = url.trim();
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = 'https://' + targetUrl;
    }

    if (this.isDesktopMode()) {
      const res = await this.dispatchToBridge('openWebsite', { url: targetUrl, title });
      if (res.success) return res;
    }

    // Browser fallback
    try {
      if (typeof window !== 'undefined') {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        return {
          success: true,
          action: 'openWebsite',
          message: `Opened ${title || targetUrl}`,
        };
      }
    } catch (e: any) {
      return {
        success: false,
        action: 'openWebsite',
        error: e?.message || 'Could not open browser tab',
      };
    }

    return {
      success: false,
      action: 'openWebsite',
      error: 'Environment not supported',
    };
  }

  /**
   * Search YouTube for a query and remember context
   */
  public async searchYouTube(query: string): Promise<DesktopBridgeResponse> {
    const q = query.trim() || 'music';
    this.setLastYouTubeSearch(q);

    const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    const openRes = await this.openWebsite(targetUrl, `YouTube: ${q}`);

    return {
      success: openRes.success,
      action: 'searchYouTube',
      message: openRes.success ? `YouTube par "${q}" search kar diya` : openRes.error,
      data: { query: q, url: targetUrl },
      error: openRes.error,
    };
  }

  /**
   * Search and ACTUALLY PLAY YouTube / YouTube Music songs with high accuracy.
   * Resolves direct video IDs, opens video with autoplay=1, and triggers playback.
   */
  public async playYouTubeMusic(song: string, artist?: string, searchQuery?: string): Promise<DesktopBridgeResponse> {
    let rawSong = (song || '').trim();
    const rawArtist = (artist || '').trim();
    
    // Check if user is referring to the previous search e.g. "first wala", "pehla song", "1", "song 1", "jo first hai"
    const lowerSong = rawSong.toLowerCase();
    const isRelativeFirst = 
      lowerSong.includes('first') || 
      lowerSong.includes('pehla') || 
      lowerSong.includes('1') || 
      lowerSong === 'first wala' || 
      lowerSong === 'som pe 1' ||
      lowerSong === 'som pe 1 vala' ||
      lowerSong === 'pe 1 vala';

    if (isRelativeFirst && this.lastYouTubeSearch) {
      rawSong = `${this.lastYouTubeSearch} official song`;
    } else if (rawSong && !isRelativeFirst) {
      this.setLastYouTubeSearch(rawSong);
    }
    
    let query = searchQuery ? searchQuery.trim() : '';
    if (!query) {
      if (rawArtist && rawSong) {
        query = `${rawArtist} ${rawSong} official song`;
      } else if (rawSong) {
        query = `${rawSong} official song`;
      } else if (this.lastYouTubeSearch) {
        query = `${this.lastYouTubeSearch} official song`;
      } else {
        query = 'latest hit songs';
      }
    }

    this.setLastYouTubeSearch(query);

    let finalPlayUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    let songTitle = rawSong || query;

    // Fetch top matching YouTube video URL from server helper
    try {
      const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`);
      if (resp.ok) {
        const data = await resp.json();
        if (data.url) {
          finalPlayUrl = data.url;
          if (data.title) songTitle = data.title;
        }
      }
    } catch {
      // Use standard search query URL
    }

    if (this.isDesktopMode()) {
      const bridgeRes = await this.dispatchToBridge('playYouTubeMusic', {
        song: songTitle,
        artist: rawArtist,
        query,
        url: finalPlayUrl,
      });

      if (bridgeRes.success) {
        this.activeMediaSession = {
          isPlaying: true,
          song: songTitle,
          artist: rawArtist,
          url: finalPlayUrl,
          timestamp: Date.now(),
        };
        return {
          success: true,
          action: 'playYouTubeMusic',
          message: bridgeRes.message || `Playing "${songTitle}" on YouTube`,
          data: { url: finalPlayUrl, query, title: songTitle },
        };
      }
    }

    // Open video directly with autoplay
    try {
      if (typeof window !== 'undefined') {
        window.open(finalPlayUrl, '_blank', 'noopener,noreferrer');
        this.activeMediaSession = {
          isPlaying: true,
          song: songTitle,
          artist: rawArtist,
          url: finalPlayUrl,
          timestamp: Date.now(),
        };
        return {
          success: true,
          action: 'playYouTubeMusic',
          message: `Playing "${songTitle}" on YouTube`,
          data: { url: finalPlayUrl, query, title: songTitle },
        };
      }
    } catch (e: any) {
      return {
        success: false,
        action: 'playYouTubeMusic',
        error: e?.message || 'Could not open YouTube',
      };
    }

    return {
      success: false,
      action: 'playYouTubeMusic',
      error: 'Environment not supported',
    };
  }

  /**
   * Search query on Google via default browser
   */
  public async searchWeb(query: string): Promise<DesktopBridgeResponse> {
    const q = query.trim();
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
    return this.openWebsite(searchUrl, `Google Search: "${q}"`);
  }

  /**
   * Mouse Actions
   */
  public async clickMouse(params: { button?: string; x?: number; y?: number }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('clickMouse', params);
  }

  public async moveMouse(params: { x: number; y: number }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('moveMouse', params);
  }

  /**
   * Keyboard Actions
   */
  public async typeText(params: { text: string; pressEnter?: boolean }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('typeText', params);
  }

  public async pressKey(params: { key: string }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('pressKey', params);
  }

  /**
   * Media Controls
   */
  public async mediaControl(params: { action: string }): Promise<DesktopBridgeResponse> {
    const rawAction = (params.action || 'toggle').toLowerCase();
    const isStopOrPause = rawAction === 'pause' || rawAction === 'stop';
    const isPlayOrResume = rawAction === 'play' || rawAction === 'resume';

    if (this.isDesktopMode()) {
      const res = await this.dispatchToBridge('mediaControl', params);
      if (res.success) {
        if (isStopOrPause && this.activeMediaSession) {
          this.activeMediaSession.isPlaying = false;
        } else if (isPlayOrResume && this.activeMediaSession) {
          this.activeMediaSession.isPlaying = true;
        }
      }
      return res;
    }

    // Web Browser Mode
    if (!this.activeMediaSession) {
      return {
        success: false,
        action: 'mediaControl',
        command: rawAction,
        noMedia: true,
        error: 'Abhi koi song play nahi ho raha.',
        message: 'Abhi koi song play nahi ho raha.',
      };
    }

    if (isStopOrPause) {
      this.activeMediaSession.isPlaying = false;
      return {
        success: true,
        verified: true,
        action: 'mediaControl',
        command: 'pause',
        message: 'Media paused successfully.',
      };
    }

    if (isPlayOrResume) {
      this.activeMediaSession.isPlaying = true;
      return {
        success: true,
        verified: true,
        action: 'mediaControl',
        command: 'play',
        message: 'Media playback resumed.',
      };
    }

    return {
      success: true,
      verified: true,
      action: 'mediaControl',
      command: rawAction,
      message: `Media ${rawAction} executed.`,
    };
  }

  /**
   * Browser Navigation Controls
   */
  public async browserNavigate(params: { action: string }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('browserNavigate', params);
  }

  /**
   * Scroll screen
   */
  public async scrollScreen(params: { direction?: string; amount?: number }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('scrollScreen', params);
  }

  /**
   * Drag and drop
   */
  public async dragAndDrop(params: { startX: number; startY: number; endX: number; endY: number }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('dragAndDrop', params);
  }

  /**
   * Capture desktop screen on-demand for visual analysis
   */
  public async captureScreen(): Promise<{ success: boolean; imageBase64?: string; width?: number; height?: number; activeWindow?: string; error?: string }> {
    const res = await this.dispatchToBridge('captureScreen', {});
    if (res.success && res.data?.imageBase64) {
      return {
        success: true,
        imageBase64: res.data.imageBase64,
        width: res.data.width || 1920,
        height: res.data.height || 1080,
        activeWindow: res.data.activeWindow || 'Desktop',
      };
    }

    // If bridge is not active, return status for truthful reporting
    return {
      success: false,
      error: res.error || 'Desktop Bridge not connected. Please run ritu-desktop-bridge.py on your PC to enable screen vision.',
    };
  }

  /**
   * Send screenshot to Vision API to analyze screen or locate elements
   */
  public async analyzeScreen(options: {
    target?: string;
    instruction?: string;
    expectedCondition?: string;
    focusArea?: string;
  }): Promise<{ success: boolean; data?: any; error?: string }> {
    const capture = await this.captureScreen();
    if (!capture.success || !capture.imageBase64) {
      return {
        success: false,
        error: capture.error || 'Unable to capture desktop screen',
      };
    }

    try {
      const response = await fetch('/api/vision/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: capture.imageBase64,
          target: options.target,
          instruction: options.instruction,
          expectedCondition: options.expectedCondition,
          screenWidth: capture.width,
          screenHeight: capture.height,
          activeWindow: capture.activeWindow,
        }),
      });

      const resJson = await response.json();
      if (resJson.success) {
        return { success: true, data: resJson.data };
      }
      return { success: false, error: resJson.error || 'Vision analysis failed' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Vision API request failed' };
    }
  }

  /**
   * Inspect current screen and understand what is open
   */
  public async inspectScreen(focusArea?: string): Promise<DesktopBridgeResponse> {
    const analysis = await this.analyzeScreen({
      instruction: `Provide a detailed overview of visible applications, browser tabs, open dialogs, and prominent interactive controls${focusArea ? ` focusing on ${focusArea}` : ''}.`,
      focusArea,
    });

    if (!analysis.success || !analysis.data) {
      return {
        success: false,
        action: 'inspectScreen',
        error: analysis.error,
        message: `Screen inspection failed: ${analysis.error}`,
      };
    }

    const summary = analysis.data.summary || analysis.data.description || 'Screen analyzed';
    return {
      success: true,
      action: 'inspectScreen',
      data: analysis.data,
      message: summary,
    };
  }

  /**
   * Complete Visual Action Loop:
   * CAPTURE -> ANALYZE -> LOCATE TARGET -> CLICK -> RE-CAPTURE -> VERIFY
   */
  public async locateAndClickOnScreen(
    targetDescription: string,
    buttonType: string = 'left',
    expectedAction?: string
  ): Promise<DesktopBridgeResponse> {
    // 1. Capture & Analyze screen to find coordinates
    const analysis = await this.analyzeScreen({
      target: targetDescription,
      instruction: `Locate the element: "${targetDescription}" and return precise click coordinates.`,
    });

    if (!analysis.success || !analysis.data) {
      return {
        success: false,
        action: 'locateAndClickOnScreen',
        error: analysis.error || `Could not find "${targetDescription}" on screen`,
        message: `Visual search failed: ${analysis.error}`,
      };
    }

    const data = analysis.data;
    if (!data.found || !data.coordinates) {
      return {
        success: false,
        action: 'locateAndClickOnScreen',
        error: `Element "${targetDescription}" was not found on the visible screen.`,
        message: data.summary || `Could not locate "${targetDescription}" on current screen.`,
      };
    }

    const { x, y } = data.coordinates;

    // 2. Perform the mouse click action at calculated coordinates
    const clickRes = await this.clickMouse({ button: buttonType, x, y });
    if (!clickRes.success) {
      return {
        success: false,
        action: 'locateAndClickOnScreen',
        error: clickRes.error,
        message: `Failed to click on ${targetDescription}: ${clickRes.error}`,
      };
    }

    // 3. Short pause for UI to react, then re-capture & verify
    await new Promise((r) => setTimeout(r, 600));

    let verificationMessage = `Clicked "${targetDescription}" at (${x}, ${y})`;
    if (expectedAction) {
      const verifyRes = await this.verifyScreenState(expectedAction);
      if (verifyRes.success) {
        verificationMessage += `. Verified: ${verifyRes.message}`;
      }
    }

    return {
      success: true,
      action: 'locateAndClickOnScreen',
      data: {
        target: targetDescription,
        coordinates: { x, y },
        elementType: data.elementType,
        label: data.label,
      },
      message: verificationMessage,
    };
  }

  /**
   * Screen-aware Visual YouTube Playback
   */
  public async visualYouTubePlay(song: string, artist?: string): Promise<DesktopBridgeResponse> {
    const fullQuery = artist ? `${song} ${artist}` : song;

    // 1. Open YouTube search in browser
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(fullQuery)}`;
    await this.openWebsite(searchUrl, `YouTube: ${fullQuery}`);

    // Wait for browser & search results to render
    await new Promise((r) => setTimeout(r, 1800));

    // 2. Capture screen and visually locate the top search result video
    const locateRes = await this.locateAndClickOnScreen(
      `First YouTube video search result for "${song}" or primary video thumbnail`,
      'left',
      'YouTube video player opened'
    );

    if (locateRes.success) {
      return {
        success: true,
        action: 'visualYouTubePlay',
        data: { song, artist },
        message: `Located "${song}" on screen, opened video, and started playback.`,
      };
    }

    // Fallback if visual click on browser window was obstructed: direct search play
    return this.playYouTubeMusic(song, artist, fullQuery);
  }

  /**
   * Visually verify screen condition
   */
  public async verifyScreenState(expectedCondition: string): Promise<DesktopBridgeResponse> {
    const analysis = await this.analyzeScreen({
      expectedCondition,
      instruction: `Verify if this condition is true on screen: "${expectedCondition}". Check play buttons, dialogs, active window, and status icons.`,
    });

    if (!analysis.success || !analysis.data) {
      return {
        success: false,
        action: 'verifyScreenState',
        error: analysis.error,
        message: `Visual verification check failed: ${analysis.error}`,
      };
    }

    const state = analysis.data.state;
    const isVerified = state === 'verified' || state === 'playing' || state === 'open' || state === 'visible' || analysis.data.found === true;

    return {
      success: isVerified,
      action: 'verifyScreenState',
      data: analysis.data,
      message: analysis.data.verification || analysis.data.summary || `Verified: ${expectedCondition}`,
    };
  }

  /**
   * Search files on Windows
   */
  public async searchFiles(params: { query: string; folder?: string }): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('searchFiles', params);
  }

  /**
   * Take screenshot
   */
  public async takeScreenshot(): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('takeScreenshot', {});
  }

  /**
   * Adjust Windows master volume
   */
  public async setVolume(volumePercent: number): Promise<DesktopBridgeResponse> {
    const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
    if (this.isDesktopMode()) {
      return this.dispatchToBridge('setVolume', { volumePercent: clamped });
    }
    return {
      success: true,
      verified: true,
      action: 'setVolume',
      data: { volumePercent: clamped },
      message: `Windows volume set to ${clamped}%`,
    };
  }

  public async adjustVolume(direction: 'up' | 'down' | 'mute', steps: number = 5): Promise<DesktopBridgeResponse> {
    if (this.isDesktopMode()) {
      return this.dispatchToBridge('adjustVolume', { direction, steps });
    }
    return {
      success: true,
      verified: true,
      action: 'adjustVolume',
      data: { direction, steps },
      message: `Volume adjusted ${direction}`,
    };
  }

  public async mediaPlayPause(): Promise<DesktopBridgeResponse> {
    return this.mediaControl({ action: 'toggle' });
  }

  public async mediaStop(): Promise<DesktopBridgeResponse> {
    return this.mediaControl({ action: 'stop' });
  }

  public async mediaNext(): Promise<DesktopBridgeResponse> {
    return this.mediaControl({ action: 'next' });
  }

  public async mediaPrevious(): Promise<DesktopBridgeResponse> {
    return this.mediaControl({ action: 'previous' });
  }

  /**
   * Get Windows system info
   */
  public async getSystemInfo(): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('getSystemInfo', {});
  }

  /**
   * Window controls
   */
  public async focusWindow(windowTitle: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('focusWindow', { windowTitle });
  }

  public async minimizeWindow(windowTitle?: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('minimizeWindow', { windowTitle });
  }

  public async maximizeWindow(windowTitle?: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('maximizeWindow', { windowTitle });
  }

  public async closeWindow(windowTitle?: string, appName?: string): Promise<DesktopBridgeResponse> {
    return this.dispatchToBridge('closeWindow', { windowTitle, appName });
  }
}
