import React from 'react';
import { HelpCircle, X, MessageSquare, Globe, CloudSun, Calculator, Bell, Sparkles } from 'lucide-react';

interface RituInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RituInfoModal: React.FC<RituInfoModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const samplePrompts = [
    {
      icon: <Globe className="w-4 h-4 text-[#FF4E00]" />,
      category: 'Hinglish Command',
      text: '"Ritu, mera Chrome open karo aur YouTube par AI search karo."',
    },
    {
      icon: <CloudSun className="w-4 h-4 text-[#FF4E00]" />,
      category: 'Weather (Hinglish)',
      text: '"Aaj Delhi mein weather kaisa hai?"',
    },
    {
      icon: <Calculator className="w-4 h-4 text-[#FF4E00]" />,
      category: 'Hindi / Math',
      text: '"1450 ko 12 se divide karke batao."',
    },
    {
      icon: <Bell className="w-4 h-4 text-[#FF4E00]" />,
      category: 'English Reminder',
      text: '"Remind me to join the team sync at 4 PM."',
    },
    {
      icon: <MessageSquare className="w-4 h-4 text-[#FF4E00]" />,
      category: 'Witty Chit-Chat',
      text: '"Thoda tease karo ya koi accha joke sunao!"',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md p-6 rounded-3xl bg-[#0a0a0a] border border-white/10 shadow-2xl shadow-black">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FF4E00]/20 text-[#FF4E00]">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white/90">Speaking with Ritu</h3>
              <p className="text-xs text-white/40">Real-time voice-to-voice conversation tips</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Personality Card */}
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-[#FF4E00] font-bold text-sm mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Who is Ritu?</span>
            </div>
            <p className="text-xs text-white/70 leading-relaxed">
              Ritu is a young, confident, witty, and charming Indian female AI companion. She speaks effortlessly in Hindi, English, and Hinglish with natural code-switching, real-time voice responses, and interactive tool execution.
            </p>
          </div>

          {/* Chrome Extension Card */}
          <div className="p-4 rounded-2xl bg-[#FF4E00]/10 border border-[#FF4E00]/25 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-[#FF4E00] font-bold text-xs">
                <span>Ritu Chrome Extension (Ctrl + M)</span>
              </div>
              <p className="text-[11px] text-white/70 mt-0.5">
                Text-first browser side panel & research assistant
              </p>
            </div>
            <a
              href="/api/extension/download-zip"
              download="Ritu-AI-Extension.zip"
              className="px-3 py-1.5 rounded-xl bg-[#FF4E00] text-white text-xs font-semibold hover:bg-[#ff6524] transition-colors"
            >
              Download ZIP
            </a>
          </div>

          {/* Sample Prompts */}
          <div>
            <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-2.5">
              Things you can ask Ritu:
            </h4>
            <div className="space-y-2">
              {samplePrompts.map((p, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-white/5 border border-white/5 flex items-start gap-3 hover:bg-white/10 transition-colors"
                >
                  <div className="mt-0.5">{p.icon}</div>
                  <div>
                    <span className="text-[10px] font-bold text-[#FF4E00] uppercase tracking-widest">
                      {p.category}
                    </span>
                    <p className="text-xs font-medium text-white/90 mt-0.5">{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 text-center">
          <p className="text-xs text-white/40">
            Tap the central microphone button to start or end a live audio session.
          </p>
        </div>
      </div>
    </div>
  );
};
