/**
 * Core type definitions for Ritu AI Assistant
 */

export type RituState =
  | 'disconnected'
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'user_speaking'
  | 'thinking'
  | 'speaking'
  | 'error';

export type VoiceName = 'Aoede' | 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export interface VoiceOption {
  id: VoiceName;
  name: string;
  personalityTag: string;
  gender: 'female' | 'male';
}

export interface ToolCallAction {
  id: string;
  name: string;
  args: Record<string, any>;
  result?: any;
  timestamp: number;
  status: 'executing' | 'completed' | 'error';
  displaySummary?: string;
}

export interface AudioLevels {
  input: number;  // 0.0 to 1.0 (Mic level)
  output: number; // 0.0 to 1.0 (Ritu speaking level)
  frequencies: number[]; // Spectrum array for visualization
}

export interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'ritu';
  text: string;
  timestamp: number;
  isPartial?: boolean;
}

export type ConversationState =
  | 'DISCONNECTED'
  | 'LISTENING'
  | 'USER_SPEAKING'
  | 'THINKING'
  | 'RITU_SPEAKING'
  | 'RESPONSE_COMPLETE';

export interface ConversationMessage {
  id: string;
  sender: 'user' | 'ritu';
  text: string;
  timestamp: number;
  isStreaming?: boolean;
  status?: 'speaking' | 'completed' | 'interrupted';
  toolActionSummary?: string;
}

export interface ReminderItem {
  id: string;
  text: string;
  time?: string;
  completed: boolean;
  createdAt: number;
}

export interface WeatherCardData {
  location: string;
  temp: string;
  condition: string;
  high?: string;
  low?: string;
  humidity?: string;
}

export interface CalculationCardData {
  expression: string;
  result: string;
}

export interface WebsiteActionData {
  url: string;
  title: string;
}

export interface SystemStatusData {
  volume: number; // 0-100
  brightness: number; // 0-100
  isMicMuted: boolean;
  wifiConnected: boolean;
  wifiSsid?: string;
  bluetoothEnabled: boolean;
  batteryLevel: number; // 0-100
  isCharging: boolean;
}

export interface DesktopWindowItem {
  id: string;
  title: string;
  appName: string;
  icon?: string;
  minimized: boolean;
  active: boolean;
  url?: string;
}

export interface PendingConfirmation {
  id: string;
  actionName: string;
  displaySummary: string;
  args: Record<string, any>;
  timestamp: number;
}

export type MemoryType = 'working' | 'episodic' | 'semantic';

export interface MemoryItem {
  id: string;
  type: MemoryType;
  category: string; // e.g. "preference", "user_fact", "project", "habit", "system"
  key: string;
  value: string;
  createdAt: number;
  updatedAt: number;
  accessCount?: number;
}

export type BridgeConnectionState = 'connected' | 'connecting' | 'reconnecting' | 'disconnected' | 'error';

export interface BridgeLogEntry {
  id: string;
  action: string;
  timestamp: number;
  success: boolean;
  message?: string;
  error?: string;
  durationMs?: number;
}

export interface BridgeDiagnostics {
  state: BridgeConnectionState;
  isBridgeInstalled: boolean;
  isBridgeRunning: boolean;
  bridgeVersion: string;
  permissionStatus: string;
  pingLatencyMs: number | null;
  lastPingTimestamp: number | null;
  uptimeSeconds?: number;
  port: number;
  protocol: 'Electron IPC' | 'Local WebSocket (ws://127.0.0.1:49215)' | 'Local REST API (http://127.0.0.1:49216)' | 'None';
  activeWindow?: string;
  lastActionLog: BridgeLogEntry | null;
  recentLogs: BridgeLogEntry[];
}


