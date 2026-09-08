import React from 'react';
import { TranscriptEntry } from '../types';
import { Sparkles, MessageSquare } from 'lucide-react';

interface RituCaptionOverlayProps {
  transcripts: TranscriptEntry[];
}

export const RituCaptionOverlay: React.FC<RituCaptionOverlayProps> = ({ transcripts }) => {
  if (transcripts.length === 0) return null;

  const latest = transcripts[0];

  return (
    <div className="fixed top-20 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-[480px] z-30 pointer-events-none">
      <div className="px-4 py-2.5 rounded-full bg-white/5 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black flex items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="p-1.5 rounded-full bg-[#FF4E00]/20 text-[#FF4E00] shrink-0">
          <MessageSquare className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-[#FF4E00] uppercase tracking-widest">
              {latest.speaker === 'ritu' ? 'Ritu' : 'You'}
            </span>
          </div>
          <p className="text-xs font-medium text-white/90 truncate">{latest.text}</p>
        </div>
      </div>
    </div>
  );
};
