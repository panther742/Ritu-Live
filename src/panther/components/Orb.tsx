import { Mic, MicOff } from 'lucide-react';

export function Orb({
  listening,
  thinking,
  scale = 1,
  onTap,
}: {
  listening: boolean;
  thinking: boolean;
  scale: number;
  onTap: () => void;
}) {
  return (
    <button
      onClick={onTap}
      aria-label="Panther voice button"
      className="relative group outline-none cursor-pointer"
      style={{ transform: `scale(${scale})` }}
    >
      {/* halo */}
      <div className="absolute inset-0 -m-8 rounded-full bg-indigo-500/15 blur-3xl animate-pulse-halo" />

      {/* outer ring */}
      <div
        className={`relative w-56 h-56 md:w-64 md:h-64 rounded-full flex items-center justify-center transition-all duration-500 ${
          listening
            ? 'bg-cyan-400/10 border-cyan-400/50 shadow-[0_0_60px_rgba(34,211,238,0.28)]'
            : thinking
              ? 'bg-violet-500/10 border-violet-400/40 shadow-[0_0_50px_rgba(139,92,246,0.25)]'
              : 'bg-indigo-500/8 border-indigo-400/25 shadow-[0_0_34px_rgba(129,140,248,0.20)]'
        }`}
      >
        <div className="absolute inset-2 rounded-full border border-dashed border-white/10 animate-spin-slow" />
        <div className="absolute inset-5 rounded-full border border-white/5" />

        {/* inner core */}
        <div
          className={`relative w-36 h-36 md:w-40 md:h-40 rounded-full flex items-center justify-center transition-all duration-500 ${
            listening
              ? 'bg-gradient-to-br from-cyan-400/25 via-indigo-500/20 to-violet-500/25'
              : thinking
                ? 'bg-gradient-to-br from-violet-500/25 via-purple-500/25 to-indigo-500/25'
                : 'bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-slate-800/30'
          }`}
        >
          {/* Panther emblem */}
          <div className="relative flex items-center justify-center">
            <Sparkle className={`w-14 h-14 md:w-16 md:h-16 ${listening ? 'text-cyan-200' : thinking ? 'text-violet-200' : 'text-indigo-200'}`} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div
                className={`w-16 h-16 md:w-20 md:h-20 rounded-full border ${
                  listening ? 'border-cyan-300/40' : thinking ? 'border-violet-300/40' : 'border-indigo-300/20'
                }`}
              />
            </div>
          </div>
        </div>

        {/* orbiting dot */}
        <div className="absolute inset-0 rounded-full animate-spin-slow">
          <div className="absolute top-1/2 left-1/2 -mt-1 -ml-1 w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_14px_rgba(103,232,249,0.9)]" />
        </div>
      </div>

      {/* mic chip */}
      <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 glass rounded-full px-4 py-2 text-[11px] font-semibold text-white/80 z-10">
        {listening ? <MicOff size={14} className="text-rose-300" /> : <Mic size={14} className="text-cyan-300" />}
        <span>{listening ? 'Stop' : 'Tap to talk'}</span>
      </div>
    </button>
  );
}

function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.5 14 9l6.5 2-6.5 2-2 6.5L10 13l-6.5-2L10 9l2-6.5Z" />
      <path d="M18.5 3.5l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7.7-2.1Z" />
    </svg>
  );
}
