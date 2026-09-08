import React, { useState, useEffect, useRef } from 'react';
import { LiveSession } from './lib/LiveSession';
import { WakeWordEngine } from './lib/WakeWordEngine';
import {
  AudioLevels,
  ConversationMessage,
  ConversationState,
  ReminderItem,
  RituState,
  ToolCallAction,
  TranscriptEntry,
  VoiceName,
  WeatherCardData,
} from './types';
import { RituHeader } from './components/RituHeader';
import { RituMicButton } from './components/RituMicButton';
import { RituWaveformBar } from './components/RituWaveformBar';
import { RituToolHUD } from './components/RituToolHUD';
import { RituVoiceModal } from './components/RituVoiceModal';
import { RituInfoModal } from './components/RituInfoModal';
import { RituDesktopControlPanel } from './components/RituDesktopControlPanel';
import { RituConfirmationModal } from './components/RituConfirmationModal';
import { RituTextCommandInput } from './components/RituTextCommandInput';
import { RituLiveTranscriptOverlay } from './components/RituLiveTranscriptOverlay';
import { DesktopBridge } from './lib/DesktopBridge';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function App() {
  const [state, setState] = useState<RituState>('disconnected');
  const [conversationState, setConversationState] = useState<ConversationState>('DISCONNECTED');
  const [conversationMessages, setConversationMessages] = useState<ConversationMessage[]>([]);

  const [voice, setVoice] = useState<VoiceName>('Aoede');
  const [isMicAvailable, setIsMicAvailable] = useState<boolean>(true);
  const [audioLevels, setAudioLevels] = useState<AudioLevels>({
    input: 0,
    output: 0,
    frequencies: new Array(16).fill(0),
  });
  const [activeTool, setActiveTool] = useState<ToolCallAction | null>(null);
  const [weather, setWeather] = useState<WeatherCardData | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);

  // Internal developer diagnostics route (?debug=bridge or #debug or Ctrl+Shift+D)
  // MUST NOT appear on normal home screen
  const [isDebugRoute, setIsDebugRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('debug') === 'bridge' ||
      params.get('debug') === 'true' ||
      window.location.hash === '#debug' ||
      window.location.pathname === '/debug'
    );
  });

  const liveSessionRef = useRef<LiveSession | null>(null);
  const wakeWordEngineRef = useRef<WakeWordEngine | null>(null);

  // Background Desktop Bridge Connection & Auto-Reconnect
  useEffect(() => {
    // 1. Silently initialize & connect to Windows Desktop Bridge in background
    DesktopBridge.getInstance();

    // 2. Developer keyboard shortcut (Ctrl+Shift+D) to toggle diagnostics overlay for debugging
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        setIsDebugRoute((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    // Instantiate LiveSession with state sync handlers
    const session = new LiveSession({
      voice,
      onStateChange: (s) => {
        setState(s);
      },
      onConversationChange: (msgs, convState) => {
        setConversationMessages(msgs);
        setConversationState(convState);
      },
      onLevelsChange: (levels) => {
        setAudioLevels(levels);
      },
      onToolActionChange: (action) => setActiveTool(action),
      onRemindersChange: (rems) => setReminders(rems),
      onWeatherChange: (w) => setWeather(w),
      onErrorChange: (err) => setErrorMessage(err),
      onTranscriptsChange: (tr) => {
        setTranscripts(tr);
      },
      onMicStatusChange: (isAvailable) => {
        setIsMicAvailable(isAvailable);
      },
    });
    liveSessionRef.current = session;

    // Initialize Wake Word Engine
    const wakeEngine = new WakeWordEngine({
      onWakeWordDetected: async (commandAfterWakeWord) => {
        if (!liveSessionRef.current) return;
        setErrorMessage(null);
        try {
          await liveSessionRef.current.connect(voice);
          if (commandAfterWakeWord) {
            setTimeout(() => {
              liveSessionRef.current?.sendTextMessage(commandAfterWakeWord);
            }, 300);
          }
        } catch (e) {
          console.warn('[Ritu] Wake-word connect error:', e);
        }
      },
    });
    wakeWordEngineRef.current = wakeEngine;

    return () => {
      wakeEngine.destroy();
      session.destroy();
    };
  }, [voice]);

  // Manage wake word listening based on active conversation state
  useEffect(() => {
    if (!wakeWordEngineRef.current) return;

    if (state === 'disconnected') {
      wakeWordEngineRef.current.start();
    } else {
      wakeWordEngineRef.current.stop();
    }
  }, [state]);

  const handleToggleSession = async () => {
    if (!liveSessionRef.current) return;

    if (state === 'disconnected' || state === 'error') {
      setErrorMessage(null);
      await liveSessionRef.current.connect(voice);
    } else {
      liveSessionRef.current.disconnect();
    }
  };

  const handleSelectVoice = (newVoice: VoiceName) => {
    setVoice(newVoice);
    if (liveSessionRef.current) {
      liveSessionRef.current.setVoice(newVoice);
    }
  };

  const handleQuickCommand = async (cmdText: string) => {
    if (!liveSessionRef.current) return;
    await liveSessionRef.current.sendTextMessage(cmdText);
  };

  const handleClearHistory = () => {
    if (liveSessionRef.current) {
      liveSessionRef.current.clearConversation();
    }
    setConversationMessages([]);
  };

  const handleConfirmSecurityAction = async () => {
    if (activeTool && liveSessionRef.current) {
      const toolName = activeTool.name;
      const toolArgs = { ...activeTool.args, confirmedByUser: true };
      await liveSessionRef.current.executeToolDirectly(toolName, toolArgs);
      setActiveTool(null);
    }
  };

  const handleCancelSecurityAction = () => {
    setActiveTool(null);
  };

  const isLiveConnected = state === 'listening' || state === 'user_speaking' || state === 'thinking' || state === 'speaking';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050505] text-white flex flex-col font-sans select-none">
      {/* Atmospheric Background Glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#FF4E00] opacity-10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-[#4F46E5] opacity-20 blur-[150px] rounded-full" />
        <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-[#EC4899] opacity-10 blur-[100px] rounded-full" />
      </div>

      {/* Header Bar */}
      <RituHeader
        state={state}
        currentVoice={voice}
        onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
        onOpenInfoModal={() => setIsInfoModalOpen(true)}
      />

      {/* Internal Developer Diagnostics Overlay - Only accessible via debug route (?debug=bridge, #debug) or Ctrl+Shift+D. NEVER on the normal Ritu home screen */}
      {isDebugRoute && (
        <RituDesktopControlPanel
          activeTool={activeTool}
          onQuickCommand={handleQuickCommand}
          onClose={() => setIsDebugRoute(false)}
        />
      )}

      {/* Security Confirmation Modal */}
      <RituConfirmationModal
        pendingAction={activeTool}
        onConfirm={handleConfirmSecurityAction}
        onCancel={handleCancelSecurityAction}
      />

      {/* Error Alert Banner if connection or API Key fails */}
      {errorMessage && (
        <div className="mx-4 mt-3 z-30 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex items-center justify-between gap-3 shadow-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <p className="text-xs font-medium truncate">{errorMessage}</p>
          </div>
          <button
            onClick={handleToggleSession}
            className="px-3 py-1 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Main Voice Canvas Container - Centered Voice Orb Layout */}
      <main className="relative flex-1 flex flex-col items-center justify-center py-6 px-4 z-10 overflow-y-auto">
        {/* Central Voice Orb Assembly */}
        <div className="my-auto flex flex-col items-center justify-center">
          <RituMicButton state={state} onToggleSession={handleToggleSession} />
        </div>

        {/* Realtime Audio Spectrum Equalizer Bar */}
        <RituWaveformBar state={state} audioLevels={audioLevels} />

        {/* Text / Quick Command Input Box */}
        <RituTextCommandInput
          onSendCommand={handleQuickCommand}
          isMicAvailable={isMicAvailable}
          isConnected={isLiveConnected}
        />
      </main>

      {/* YouTube Live-Chat Style Floating Transcript Overlay */}
      <RituLiveTranscriptOverlay
        messages={conversationMessages}
        conversationState={conversationState}
      />

      {/* Floating Action Cards & Reminders HUD */}
      <RituToolHUD weather={weather} reminders={reminders} />

      {/* Voice Selection Modal */}
      <RituVoiceModal
        isOpen={isVoiceModalOpen}
        currentVoice={voice}
        onSelectVoice={handleSelectVoice}
        onClose={() => setIsVoiceModalOpen(false)}
      />

      {/* Information / Help Modal */}
      <RituInfoModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
      />
    </div>
  );
}

