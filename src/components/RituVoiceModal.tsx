import React from 'react';
import { VoiceName, VoiceOption } from '../types';
import { Volume2, Check, X, Sparkles } from 'lucide-react';

interface RituVoiceModalProps {
  isOpen: boolean;
  currentVoice: VoiceName;
  onSelectVoice: (voice: VoiceName) => void;
  onClose: () => void;
}

const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: 'Aoede',
    name: 'Aoede',
    personalityTag: 'Warm, Charming & Natural',
    gender: 'female',
  },
  {
    id: 'Kore',
    name: 'Kore',
    personalityTag: 'Playful, Confident & Energetic',
    gender: 'female',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    personalityTag: 'Witty, Bright & Expressive',
    gender: 'female',
  },
  {
    id: 'Puck',
    name: 'Puck',
    personalityTag: 'Clever & Upbeat',
    gender: 'male',
  },
  {
    id: 'Charon',
    name: 'Charon',
    personalityTag: 'Deep, Calm & Smooth',
    gender: 'male',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    personalityTag: 'Dynamic & Bold',
    gender: 'male',
  },
];

export const RituVoiceModal: React.FC<RituVoiceModalProps> = ({
  isOpen,
  currentVoice,
  onSelectVoice,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md p-6 rounded-3xl bg-[#0a0a0a] border border-white/10 shadow-2xl shadow-black">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FF4E00]/20 text-[#FF4E00]">
              <Volume2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white/90">Ritu Voice Persona</h3>
              <p className="text-xs text-white/40">Select voice style for Gemini Live API</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 text-white/40 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Voice Selection Options */}
        <div className="py-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
          {VOICE_OPTIONS.map((v) => {
            const isSelected = v.id === currentVoice;
            return (
              <button
                key={v.id}
                onClick={() => {
                  onSelectVoice(v.id);
                  onClose();
                }}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between border text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-[#FF4E00]/15 border-[#FF4E00]/50 text-white shadow-lg shadow-[#FF4E00]/10'
                    : 'bg-white/5 border-white/5 text-white/70 hover:bg-white/10 hover:border-white/10'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold ${
                      isSelected ? 'bg-[#FF4E00] text-black' : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {v.id.substring(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white/90">{v.name}</span>
                      {v.gender === 'female' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EC4899]/20 text-[#EC4899] font-medium">
                          Female
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/40">{v.personalityTag}</p>
                  </div>
                </div>

                {isSelected && (
                  <div className="p-1.5 rounded-full bg-[#FF4E00] text-black">
                    <Check className="w-4 h-4" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer tip */}
        <div className="pt-3 border-t border-white/10 flex items-center gap-2 text-xs text-white/40">
          <Sparkles className="w-4 h-4 text-[#FF4E00] shrink-0" />
          <span>Ritu uses 24kHz HD audio generation with zero-latency voice switching.</span>
        </div>
      </div>
    </div>
  );
};
