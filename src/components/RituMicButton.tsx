import React from 'react';
import { RituState } from '../types';
import { Mic, Power, Radio } from 'lucide-react';

interface RituMicButtonProps {
  state: RituState;
  onToggleSession: () => void;
}

export const RituMicButton: React.FC<RituMicButtonProps> = ({ state, onToggleSession }) => {
  const isConnected =
    state === 'listening' ||
    state === 'user_speaking' ||
    state === 'thinking' ||
    state === 'speaking' ||
    state === 'connecting';

  const getStatusHeading = () => {
    switch (state) {
      case 'listening':
        return (
          <>
            I&apos;m <span className="italic font-serif text-[#FF4E00]">listening</span>, go ahead...
          </>
        );
      case 'user_speaking':
        return (
          <>
            Listening to <span className="italic font-serif text-[#FF4E00]">you</span>...
          </>
        );
      case 'thinking':
        return (
          <>
            Ritu is <span className="italic font-serif text-[#FF4E00]">processing</span>...
          </>
        );
      case 'speaking':
        return (
          <>
            Ritu is <span className="italic font-serif text-[#FF4E00]">speaking</span>...
          </>
        );
      case 'connecting':
        return (
          <>
            Connecting <span className="italic font-serif text-[#FF4E00]">session</span>...
          </>
        );
      case 'error':
        return (
          <>
            Session <span className="italic font-serif text-rose-500">error</span>
          </>
        );
      default:
        return (
          <>
            Talk to <span className="italic font-serif text-[#FF4E00]">Ritu</span> live
          </>
        );
    }
  };

  const getSubText = () => {
    switch (state) {
      case 'listening':
        return 'Streaming 16kHz PCM Audio';
      case 'user_speaking':
        return 'Speech Detected';
      case 'thinking':
        return 'Generating Response';
      case 'speaking':
        return 'Playing 24kHz HD Audio';
      case 'connecting':
        return 'Initializing Gemini Live API';
      case 'error':
        return 'Tap to retry connection';
      default:
        return 'Tap button to start live voice session';
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-8 z-10 my-4 w-full">
      {/* Central Voice Core with Layered Rings */}
      <div className="relative flex items-center justify-center">
        {/* Outer Orbital Rings */}
        <div className="absolute w-[280px] h-[280px] sm:w-[340px] sm:h-[340px] md:w-[420px] md:h-[420px] rounded-full border border-white/[0.04] pointer-events-none" />
        <div className="absolute w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] md:w-[340px] md:h-[340px] rounded-full border border-white/[0.07] pointer-events-none" />
        <div className="absolute w-[160px] h-[160px] sm:w-[200px] sm:h-[200px] md:w-[260px] md:h-[260px] rounded-full border border-white/[0.12] bg-gradient-to-b from-white/[0.05] to-transparent pointer-events-none" />

        {/* Ambient Glow behind button */}
        {isConnected && (
          <div className="absolute inset-0 rounded-full bg-[#FF4E00]/20 blur-2xl animate-pulse" />
        )}

        {/* Main Microphone Button */}
        <button
          onClick={onToggleSession}
          disabled={state === 'connecting'}
          className="relative w-36 h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 rounded-full bg-gradient-to-br from-[#262626] via-[#121212] to-[#050505] p-[1px] shadow-[0_0_60px_-15px_rgba(255,78,0,0.45)] hover:shadow-[0_0_80px_-10px_rgba(255,78,0,0.65)] transition-all duration-300 active:scale-95 cursor-pointer group"
          aria-label="Toggle Ritu Session"
        >
          <div className="w-full h-full rounded-full bg-[#0a0a0a] flex items-center justify-center relative overflow-hidden">
            {/* Inner Glow Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#FF4E00]/15 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />

            {/* Icon State */}
            {state === 'connecting' ? (
              <Radio className="w-10 h-10 md:w-12 md:h-12 text-[#FF4E00] animate-spin z-10" />
            ) : isConnected ? (
              <Mic className="w-10 h-10 md:w-12 md:h-12 text-[#FF4E00] animate-pulse z-10 drop-shadow-[0_0_12px_#FF4E00]" />
            ) : (
              <Power className="w-10 h-10 md:w-12 md:h-12 text-white/70 group-hover:text-[#FF4E00] transition-colors z-10" />
            )}
          </div>
        </button>
      </div>

      {/* Status Typography */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl md:text-5xl font-light tracking-tight text-white/90">
          {getStatusHeading()}
        </h2>
        <p className="text-[#FF4E00] font-mono text-[11px] sm:text-xs tracking-[0.35em] uppercase">
          {getSubText()}
        </p>
      </div>
    </div>
  );
};
