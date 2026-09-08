import React from 'react';
import { RituState, VoiceName } from '../types';
import { Volume2, HelpCircle, MessageSquare } from 'lucide-react';

interface RituHeaderProps {
  state: RituState;
  currentVoice: VoiceName;
  onOpenVoiceModal: () => void;
  onOpenInfoModal: () => void;
}

export const RituHeader: React.FC<RituHeaderProps> = ({
  state,
  currentVoice,
  onOpenVoiceModal,
  onOpenInfoModal,
}) => {
  const getStatusText = () => {
    switch (state) {
      case 'listening':
        return 'Listening Mode';
      case 'user_speaking':
        return 'Listening...';
      case 'thinking':
        return 'Thinking...';
      case 'speaking':
        return 'Speaking...';
      case 'connecting':
        return 'Connecting...';
      case 'error':
        return 'Error';
      default:
        return 'Live Voice AI';
    }
  };

  return (
    <header className="w-full px-6 md:px-12 py-5 flex items-center justify-between z-20">
      {/* Top Left Brand */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center">
          <div className="w-2.5 h-2.5 bg-[#FF4E00] rounded-full shadow-[0_0_8px_#FF4E00]" />
        </div>
        <span className="text-sm font-semibold tracking-[0.3em] uppercase text-white/90">
          Ritu
        </span>
      </div>

      {/* Center/Right Status & Controls */}
      <div className="flex items-center gap-3 md:gap-6">
        <div className="px-4 py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-md flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF4E00] animate-pulse" />
          <span className="text-[10px] font-bold tracking-widest text-[#FF4E00] uppercase">
            {getStatusText()}
          </span>
        </div>

        <button
          onClick={onOpenVoiceModal}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 backdrop-blur-md text-white/80 hover:text-white text-xs font-medium transition-all duration-200 cursor-pointer"
          title="Change Voice Persona"
        >
          <Volume2 className="w-3.5 h-3.5 text-[#FF4E00]" />
          <span className="hidden sm:inline text-white/60">Voice:</span>
          <span className="font-semibold text-white">{currentVoice}</span>
        </button>

        <button
          onClick={onOpenInfoModal}
          className="w-9 h-9 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 backdrop-blur-md flex items-center justify-center text-white/60 hover:text-white transition-all cursor-pointer"
          title="Voice Assistant Info"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

