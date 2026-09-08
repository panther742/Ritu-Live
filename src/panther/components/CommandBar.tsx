import { useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';

export function CommandBar({
  value,
  onChange,
  onSend,
  onMic,
  listening,
  micSupported,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onMic: () => void;
  listening: boolean;
  micSupported: boolean;
}) {
  return (
    <div className="px-3 pb-2 pt-1 safe-bottom">
      <div className="flex items-center gap-2 bg-white/[0.06] border border-white/10 rounded-2xl p-1.5 pl-4 shadow-2xl shadow-black/40">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSend();
          }}
          placeholder="Panther se bolo ya likho..."
          className="flex-1 bg-transparent h-11 text-sm text-white placeholder-white/35 outline-none"
          autoComplete="off"
          enterKeyHint="send"
        />
        <button
          onClick={onMic}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
            listening
              ? 'bg-rose-500/25 border border-rose-400/40 text-rose-200'
              : micSupported
                ? 'bg-indigo-500/20 border border-indigo-400/30 text-indigo-200'
                : 'bg-white/5 border border-white/10 text-white/25'
          }`}
          aria-label="Voice input"
        >
          {listening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>
        <button
          onClick={onSend}
          className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white cursor-pointer shadow-lg shadow-indigo-900/40"
          aria-label="Send"
        >
          <Send size={17} />
        </button>
      </div>
    </div>
  );
}
