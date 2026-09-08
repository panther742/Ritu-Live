import { ChevronRight, Trash2 } from 'lucide-react';
import type { TigerContext } from '../lib/brain';

export function SettingsScreen({
  context,
  onToggleVoice,
  onToggleWakeWord,
  onToggleHaptics,
  onScale,
  onLanguage,
  onClearChat,
  onReset,
}: {
  context: TigerContext;
  onToggleVoice: () => void;
  onToggleWakeWord: () => void;
  onToggleHaptics: () => void;
  onScale: (s: number) => void;
  onLanguage: (lang: 'hi' | 'en' | 'auto') => void;
  onClearChat: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-2 pb-6">
      <div className="max-w-2xl mx-auto space-y-5">
        <section>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">Voice & Assistant</h2>
          </div>
          <div className="compact glass rounded-2xl divide-y divide-white/5 overflow-hidden">
            <Toggle
              label="Voice replies"
              desc="Panther bol kar jawab dega"
              value={context.voiceEnabled}
              onToggle={onToggleVoice}
            />
            <Toggle
              label="Wake word"
              desc="Panther bolo to sunega"
              value={context.wakeWord}
              onToggle={onToggleWakeWord}
            />
            <Toggle
              label="Haptic feedback"
              desc="Tap par phone vibrate kare"
              value={context.haptics}
              onToggle={onToggleHaptics}
            />
            <div className="px-4 py-3">
              <p className="text-xs font-semibold text-white/80">Avatar size</p>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[10px] text-white/40">Small</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.2}
                  step={0.05}
                  value={context.avatarScale}
                  onChange={(e) => onScale(Number(e.target.value))}
                  className="flex-1 accent-indigo-500"
                />
                <span className="text-[10px] text-white/40">Large</span>
              </div>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs font-semibold text-white/80">Language</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['auto', 'hi', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onLanguage(lang)}
                    className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      context.language === lang
                        ? 'bg-indigo-500/25 border-indigo-400/40 text-white'
                        : 'bg-white/5 border-white/10 text-white/45'
                    }`}
                  >
                    {lang === 'auto' ? 'Auto' : lang === 'hi' ? 'हिंदी' : 'English'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">About Panther</h2>
          </div>
          <div className="compact glass rounded-2xl divide-y divide-white/5 overflow-hidden">
            <InfoRow icon="Sparkles" label="Version" value="1.0.0" />
            <InfoRow icon="Mic" label="Voice" value="On-device TTS + Speech" />
            <InfoRow icon="CloudSun" label="Weather" value="Open-Meteo" />
            <InfoRow icon="Search" label="Web" value="DuckDuckGo / YouTube" />
            <InfoRow icon="Wifi" label="Mode" value="Offline-first" />
          </div>
        </section>

        <section className="space-y-2">
          <button
            onClick={onClearChat}
            className="w-full compact glass rounded-2xl px-4 py-3 flex items-center gap-3 text-white/75 cursor-pointer"
          >
            <ChevronRight size={16} className="text-white/35" />
            <span className="text-xs font-semibold">Clear chat history</span>
          </button>
          <button
            onClick={onReset}
            className="w-full compact glass rounded-2xl px-4 py-3 flex items-center gap-3 text-rose-300 cursor-pointer"
          >
            <Trash2 size={16} />
            <span className="text-xs font-semibold">Reset all data</span>
          </button>
        </section>

        <p className="text-center text-[9px] text-white/25 pb-4">
          Panther — your personal AI assistant. Made for mobile. 🐆
        </p>
      </div>
    </div>
  );
}

function Toggle({ label, desc, value, onToggle }: { label: string; desc: string; value: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer">
      <div>
        <p className="text-xs font-semibold text-white/85">{label}</p>
        <p className="text-[10px] text-white/40">{desc}</p>
      </div>
      <div className={`w-10 h-6 p-0.5 rounded-full transition-colors ${value ? 'bg-indigo-500' : 'bg-white/10'}`}>
        <div className={`w-5 h-5 rounded-full bg-white transition-transform ${value ? 'translate-x-4' : ''}`} />
      </div>
    </button>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="px-4 py-3 flex items-center justify-between">
      <span className="text-xs text-white/75">{label}</span>
      <span className="text-[10px] text-white/40">{value}</span>
    </div>
  );
}
