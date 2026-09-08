import React from 'react';
import { AudioLevels, RituState } from '../types';

interface RituWaveformBarProps {
  state: RituState;
  audioLevels: AudioLevels;
}

export const RituWaveformBar: React.FC<RituWaveformBarProps> = ({ state, audioLevels }) => {
  const isConnected =
    state === 'listening' || state === 'user_speaking' || state === 'thinking' || state === 'speaking';
  const frequencies = audioLevels.frequencies || new Array(24).fill(0.1);

  return (
    <div className="w-full max-w-lg mx-auto px-6 py-4 flex items-end justify-center gap-1.5 h-16 z-10">
      {frequencies.map((freq, idx) => {
        const heightPercent = isConnected
          ? Math.max(10, Math.min(100, freq * 100 * (state === 'speaking' ? 1.5 : 1.2)))
          : 12 + Math.sin(idx * 0.5) * 6;

        // Highlight center bars with fiery orange #FF4E00
        const isHighlight = isConnected && (idx % 3 === 0 || idx % 4 === 0);
        let barBg = 'bg-white/10';

        if (isConnected) {
          if (isHighlight || state === 'speaking') {
            barBg = 'bg-[#FF4E00] shadow-[0_0_12px_#FF4E00]';
          } else {
            barBg = 'bg-white/40';
          }
        }

        return (
          <div
            key={idx}
            className={`w-1.5 rounded-full transition-all duration-75 ease-out ${barBg}`}
            style={{
              height: `${heightPercent}%`,
            }}
          />
        );
      })}
    </div>
  );
};
