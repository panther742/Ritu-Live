import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Volume2,
  Folder,
  Compass,
  Music,
  Code,
  FileText,
  Calculator,
  Palette,
  Sparkles,
  Search,
  ShieldCheck,
  Settings,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Save,
  Activity,
  Download,
  Zap,
  RefreshCw,
  Clock,
  KeyRound,
  Layers,
  Play,
  X,
  Bug,
} from 'lucide-react';
import { BridgeDiagnostics, SystemStatusData, ToolCallAction } from '../types';
import { DesktopBridge } from '../lib/DesktopBridge';

interface RituDesktopControlPanelProps {
  activeTool?: ToolCallAction | null;
  onQuickCommand?: (commandText: string) => void;
  onClose?: () => void;
}

export const RituDesktopControlPanel: React.FC<RituDesktopControlPanelProps> = ({
  onQuickCommand,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'diagnostics' | 'commands' | 'apps' | 'setup' | 'paths'>('diagnostics');
  const [diagnostics, setDiagnostics] = useState<BridgeDiagnostics | null>(null);
  const [isTestingNotepad, setIsTestingNotepad] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [wakingBridge, setWakingBridge] = useState(false);

  // App Paths configuration state
  const [appPaths, setAppPaths] = useState<Record<string, string>>({});
  const [editingApp, setEditingApp] = useState<string>('photoshop');
  const [editingPath, setEditingPath] = useState<string>('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const bridge = DesktopBridge.getInstance();

  useEffect(() => {
    setDiagnostics(bridge.getDiagnostics());

    const unsubscribeDiag = bridge.onDiagnosticsChange((diag) => {
      setDiagnostics(diag);
    });

    const paths = bridge.loadCustomAppPaths();
    setAppPaths(paths);
    if (paths['photoshop']) {
      setEditingPath(paths['photoshop']);
    }

    return () => {
      unsubscribeDiag();
    };
  }, []);

  const handleSavePath = () => {
    if (!editingApp || !editingPath) return;
    bridge.setAppPath(editingApp, editingPath);
    setAppPaths(bridge.loadCustomAppPaths());
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleTestNotepad = async () => {
    setIsTestingNotepad(true);
    setTestResult(null);
    try {
      const res = await bridge.testOpenNotepad();
      setTestResult({
        success: res.success,
        message: res.message || (res.success ? 'Notepad verified running on Windows!' : (res.error || 'Launch failed')),
      });
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err?.message || 'Error executing test',
      });
    } finally {
      setIsTestingNotepad(false);
    }
  };

  const handleWakeBridge = () => {
    setWakingBridge(true);
    bridge.wakeDesktopBridge();
    setTimeout(() => {
      setWakingBridge(false);
    }, 2500);
  };

  const quickVoiceCommands = [
    { label: 'Ritu Notepad kholo', icon: FileText, color: 'from-amber-500 to-orange-500' },
    { label: 'Ritu YouTube pe Kesariya chalao', icon: Music, color: 'from-red-500 to-rose-500' },
    { label: 'Ritu YouTube par Arijit Singh search karo', icon: Search, color: 'from-rose-500 to-red-600' },
    { label: 'Ritu first wala song chala do', icon: Play, color: 'from-pink-500 to-rose-500' },
    { label: 'Ritu Chrome kholo, YouTube kholo aur Arijit Singh play karo', icon: Sparkles, color: 'from-purple-500 to-indigo-600' },
    { label: 'Ritu mere bookmark me jo first website hai wo kholo', icon: Compass, color: 'from-blue-500 to-indigo-500' },
    { label: 'Ritu Photoshop kholo', icon: Palette, color: 'from-purple-500 to-indigo-600' },
    { label: 'Ritu Spotify kholo', icon: Music, color: 'from-emerald-500 to-teal-500' },
    { label: 'Ritu Downloads folder kholo', icon: Folder, color: 'from-amber-500 to-orange-500' },
    { label: 'Ritu screenshot le lo', icon: Monitor, color: 'from-pink-500 to-rose-500' },
    { label: 'Ritu Calculator open karo', icon: Calculator, color: 'from-teal-500 to-emerald-500' },
  ];

  const desktopApps = [
    { name: 'Notepad', icon: FileText, action: 'Ritu Notepad kholo' },
    { name: 'Photoshop', icon: Palette, action: 'Ritu Photoshop kholo' },
    { name: 'Chrome', icon: Compass, action: 'Ritu Chrome kholo' },
    { name: 'Spotify', icon: Music, action: 'Ritu Spotify kholo' },
    { name: 'VS Code', icon: Code, action: 'Ritu VS Code open karo' },
    { name: 'Calculator', icon: Calculator, action: 'Ritu Calculator open karo' },
    { name: 'File Explorer', icon: Folder, action: 'Ritu File Explorer kholo' },
    { name: 'Terminal', icon: Terminal, action: 'Ritu Terminal kholo' },
  ];

  const handleCommandClick = (cmd: string) => {
    if (onQuickCommand) {
      onQuickCommand(cmd);
    }
  };

  const isConnected = diagnostics?.state === 'connected';
  const isConnecting = diagnostics?.state === 'connecting' || diagnostics?.state === 'reconnecting';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md pointer-events-auto font-sans animate-in fade-in duration-200">
      <div className="w-full max-w-xl p-5 rounded-3xl bg-[#0c0817]/98 border border-white/20 shadow-2xl shadow-black/90 flex flex-col gap-3 text-white max-h-[90vh] overflow-hidden">
        {/* Developer Debug Banner & Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-[#FF4E00]/20 text-[#FF4E00]">
              <Bug className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white/95">
                  Internal Diagnostics Overlay
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-white/70 font-mono">
                  ?debug=bridge
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {isConnected ? (
                  <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                    Connected ({diagnostics?.pingLatencyMs ?? 0}ms)
                  </span>
                ) : isConnecting ? (
                  <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    Connecting to local bridge...
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-rose-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Disconnected (ws://127.0.0.1:49215)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onClose && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-colors cursor-pointer"
                title="Close Diagnostics Overlay"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('diagnostics')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
              activeTab === 'diagnostics' ? 'bg-[#FF4E00] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Diagnostics
          </button>
          <button
            onClick={() => setActiveTab('commands')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
              activeTab === 'commands' ? 'bg-[#FF4E00] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Commands
          </button>
          <button
            onClick={() => setActiveTab('apps')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
              activeTab === 'apps' ? 'bg-[#FF4E00] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Apps
          </button>
          <button
            onClick={() => setActiveTab('setup')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
              activeTab === 'setup' ? 'bg-[#FF4E00] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Setup
          </button>
          <button
            onClick={() => setActiveTab('paths')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-center ${
              activeTab === 'paths' ? 'bg-[#FF4E00] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Paths
          </button>
        </div>

          {/* Tab Content: Diagnostics (Requirement 14) */}
          {activeTab === 'diagnostics' && (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
              {/* 7 Required Diagnostic Items Matrix */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {/* 1. Bridge installed */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Bridge Installed</span>
                  <span className="font-semibold text-white/90 flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${diagnostics?.isBridgeInstalled ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                    {diagnostics?.isBridgeInstalled ? 'Yes (Detected)' : 'Pending Launch'}
                  </span>
                </div>

                {/* 2. Bridge running */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Bridge Running</span>
                  <span className="font-semibold text-white/90 flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${diagnostics?.isBridgeRunning ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    {diagnostics?.isBridgeRunning ? 'Active (Background)' : 'Offline / Reconnecting'}
                  </span>
                </div>

                {/* 3. Connection status */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Connection Status</span>
                  <span className="font-bold uppercase flex items-center gap-1.5">
                    {isConnected ? (
                      <span className="text-emerald-400">CONNECTED</span>
                    ) : isConnecting ? (
                      <span className="text-amber-400">CONNECTING</span>
                    ) : (
                      <span className="text-rose-400">DISCONNECTED</span>
                    )}
                  </span>
                </div>

                {/* 4. Last heartbeat */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Last Heartbeat</span>
                  <span className="font-mono text-white/90 text-[10px]">
                    {diagnostics?.lastPingTimestamp
                      ? `${Math.max(0, Math.round((Date.now() - diagnostics.lastPingTimestamp) / 1000))}s ago (${diagnostics.pingLatencyMs ?? 0}ms)`
                      : 'None'}
                  </span>
                </div>

                {/* 5. Bridge version */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Bridge Version</span>
                  <span className="font-mono text-white/90 text-[10px]">{diagnostics?.bridgeVersion || 'v2.4.0 (Windows)'}</span>
                </div>

                {/* 6. Permission status */}
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-0.5">
                  <span className="text-white/50 text-[10px] uppercase font-semibold">Permission Status</span>
                  <span className="text-white/90 text-[10px] font-medium">{diagnostics?.permissionStatus || 'Standard User / UAC'}</span>
                </div>
              </div>

              {/* Protocol & Foreground Window */}
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-white/50">Active Protocol:</span>
                  <span className="font-mono text-white/80 text-[10px] truncate max-w-[200px]">{diagnostics?.protocol || 'None'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white/50">Active Window:</span>
                  <span className="font-mono text-emerald-300 text-[10px] truncate max-w-[220px]">{diagnostics?.activeWindow || 'Desktop'}</span>
                </div>
              </div>

              {/* Action Buttons: Safe Test & Protocol Wake */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleTestNotepad}
                  disabled={isTestingNotepad}
                  className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-[#FF4E00] to-[#ff7336] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  title="Executes open_notepad and checks Windows process list"
                >
                  {isTestingNotepad ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5" />
                      <span>Safe Test (Notepad)</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleWakeBridge}
                  disabled={wakingBridge}
                  className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                  title="Triggers ritu-bridge:// protocol to start background bridge"
                >
                  <Play className="w-3.5 h-3.5 text-[#FF4E00]" />
                  <span>{wakingBridge ? 'Triggering...' : 'Auto-Wake Bridge'}</span>
                </button>
              </div>

              {/* Test Result Banner */}
              {testResult && (
                <div className={`p-2.5 rounded-xl text-xs font-medium border ${
                  testResult.success ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}>
                  {testResult.success ? '✅ ' : '❌ '}
                  {testResult.message}
                </div>
              )}

              {/* 7. Last Command Result & Recent Logs */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10px] text-white/50 uppercase tracking-wider font-semibold">
                  <span>Last Command Result & Logs</span>
                  <Activity className="w-3 h-3 text-[#FF4E00]" />
                </div>
                {diagnostics?.recentLogs && diagnostics.recentLogs.length > 0 ? (
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1 custom-scrollbar">
                    {diagnostics.recentLogs.map((log) => (
                      <div
                        key={log.id}
                        className={`p-1.5 rounded-lg border text-[10px] font-mono flex items-center justify-between gap-2 ${
                          log.success ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-300' : 'bg-rose-500/5 border-rose-500/20 text-rose-300'
                        }`}
                      >
                        <span className="truncate">{log.action}: {log.message || log.error || 'Done'}</span>
                        {log.durationMs !== undefined && <span className="text-white/40 shrink-0">{log.durationMs}ms</span>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-white/40 italic p-2 rounded-xl bg-white/5">No desktop commands executed yet. Ask Ritu: "Notepad kholo"!</p>
                )}
              </div>
            </div>
          )}

          {/* Tab Content: Setup & Windows Native Executable (Requirement 9, 10, 11) */}
          {activeTab === 'setup' && (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar text-xs">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#FF4E00]" />
                  Production Windows Companion Build
                </span>
                <p className="text-[11px] text-white/70 leading-relaxed">
                  The desktop bridge runs as a native Windows service in the background, listening on secure local ports <code className="text-[#FF4E00] font-mono">127.0.0.1:49215</code> and <code className="text-[#FF4E00] font-mono">49216</code>.
                </p>

                <div className="pt-2 flex flex-col gap-2">
                  <a
                    href="/api/bridge/download-zip"
                    download="Ritu-Desktop-Bridge-Windows.zip"
                    className="w-full py-2 px-3 rounded-xl bg-[#FF4E00] hover:bg-[#ff6524] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download Bridge Project Package (.ZIP)
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="/build-bridge-exe.bat"
                      download="build-bridge-exe.bat"
                      className="py-1.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors text-center"
                    >
                      <Download className="w-3 h-3 text-[#FF4E00]" />
                      Build .EXE Batch
                    </a>
                    <a
                      href="/install_autorun.bat"
                      download="install_autorun.bat"
                      className="py-1.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors text-center"
                    >
                      <Download className="w-3 h-3 text-emerald-400" />
                      Auto-Start Script
                    </a>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-[11px]">
                <span className="font-bold text-white/90">How to run on Windows:</span>
                <ol className="list-decimal list-inside space-y-1 text-white/70">
                  <li>Extract the downloaded ZIP package on your PC.</li>
                  <li>Double-click <code className="text-[#FF4E00] font-mono">build-bridge-exe.bat</code> or <code className="text-[#FF4E00] font-mono">RituDesktopBridge.bat</code>.</li>
                  <li>The bridge will launch and connect automatically.</li>
                  <li>(Optional) Run <code className="text-[#FF4E00] font-mono">install_autorun.bat</code> to start on Windows boot!</li>
                </ol>
              </div>
            </div>
          )}

          {/* Quick Voice Commands Tab */}
          {activeTab === 'commands' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] text-white/50 font-medium uppercase tracking-wider">
                <span>Sample Hinglish Commands</span>
                <Sparkles className="w-3 h-3 text-[#FF4E00]" />
              </div>
              <div className="max-h-56 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
                {quickVoiceCommands.map((cmd, idx) => {
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleCommandClick(cmd.label)}
                      className="w-full p-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 flex items-center justify-between gap-2 text-left text-xs font-medium transition-all group cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`p-1.5 rounded-xl bg-gradient-to-br ${cmd.color} text-white shrink-0`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="truncate text-white/90 group-hover:text-white">{cmd.label}</span>
                      </div>
                      <Play className="w-3 h-3 text-white/30 group-hover:text-[#FF4E00] shrink-0 transition-colors" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Desktop Apps Launcher Tab */}
          {activeTab === 'apps' && (
            <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {desktopApps.map((app, idx) => {
                const Icon = app.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => handleCommandClick(app.action)}
                    className="p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 flex flex-col items-center gap-1.5 text-center transition-all group cursor-pointer"
                  >
                    <div className="p-2 rounded-xl bg-[#FF4E00]/20 text-[#FF4E00] group-hover:scale-110 transition-transform">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-semibold text-white/90 group-hover:text-white">{app.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Configurable App Paths Tab */}
          {activeTab === 'paths' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[10px] text-white/50 font-medium uppercase tracking-wider">
                <span>Configurable App Executable Paths</span>
                <Settings className="w-3 h-3 text-[#FF4E00]" />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-white/70">Select Application:</label>
                <select
                  value={editingApp}
                  onChange={(e) => {
                    const app = e.target.value;
                    setEditingApp(app);
                    setEditingPath(appPaths[app] || '');
                  }}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/20 text-xs text-white focus:outline-none focus:border-[#FF4E00]"
                >
                  <option value="notepad">Notepad (notepad.exe)</option>
                  <option value="photoshop">Photoshop (Adobe Photoshop)</option>
                  <option value="chrome">Chrome (Google Chrome)</option>
                  <option value="vs code">VS Code (Visual Studio Code)</option>
                  <option value="cursor">Cursor (AI Code Editor)</option>
                  <option value="spotify">Spotify</option>
                  <option value="discord">Discord</option>
                  <option value="calculator">Calculator</option>
                  <option value="file explorer">File Explorer</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-white/70">Executable / Binary Path:</label>
                <input
                  type="text"
                  value={editingPath}
                  onChange={(e) => setEditingPath(e.target.value)}
                  placeholder="e.g. C:\Program Files\Adobe\Photoshop.exe"
                  className="w-full px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/20 text-xs text-white font-mono placeholder:text-white/30 focus:outline-none focus:border-[#FF4E00]"
                />
              </div>

              <button
                onClick={handleSavePath}
                className="w-full py-1.5 rounded-xl bg-[#FF4E00] hover:bg-[#ff6524] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savedSuccess ? 'Saved to Bridge!' : 'Save Application Path'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };
