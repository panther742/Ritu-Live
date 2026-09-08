import React, { useState } from 'react';
import { Send, Sparkles, MicOff } from 'lucide-react';

interface RituTextCommandInputProps {
  onSendCommand: (text: string) => void;
  isMicAvailable: boolean;
  isConnected: boolean;
}

export const RituTextCommandInput: React.FC<RituTextCommandInputProps> = ({
  onSendCommand,
  isMicAvailable,
  isConnected,
}) => {
  const [inputText, setInputText] = useState('');

  const submitCommand = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    onSendCommand(trimmed);
    setInputText('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitCommand();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitCommand();
    }
  };

  return (
    <div id="ritu-text-command-container" className="w-full max-w-xl mx-auto px-4 z-20 mb-2">
      {!isMicAvailable && isConnected && (
        <div id="mic-status-banner" className="mb-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between text-[11px] text-amber-300 backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <MicOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Microphone hardware not detected. Text mode active — Ritu will speak back with full audio.</span>
          </div>
        </div>
      )}

      <form
        id="ritu-command-form"
        onSubmit={handleSubmit}
        className="relative flex items-center gap-2 p-1.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.09] focus-within:bg-white/[0.12] border border-white/15 focus-within:border-[#FF4E00]/60 shadow-lg shadow-black/40 backdrop-blur-xl transition-all"
      >
        <div className="pl-3 text-white/40 flex items-center">
          <Sparkles className="w-4 h-4 text-[#FF4E00]" />
        </div>

        <textarea
          id="ritu-command-input"
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Ritu or type command (e.g. 'Notepad kholo', 'Chrome kholo', 'Downloads folder kholo')..."
          className="flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-white placeholder-white/40 py-1.5 pr-2 font-sans resize-none overflow-hidden max-h-24 leading-relaxed"
        />

        <button
          id="btn-send-command"
          type="submit"
          disabled={!inputText.trim()}
          className={`p-2 rounded-xl transition-all cursor-pointer shrink-0 ${
            inputText.trim()
              ? 'bg-gradient-to-r from-[#FF4E00] to-orange-600 text-white shadow-[0_0_12px_rgba(255,78,0,0.4)] active:scale-95'
              : 'bg-white/5 text-white/30 cursor-not-allowed'
          }`}
          title="Send Command (Enter)"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
