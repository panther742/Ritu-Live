import { Icon } from './Icons';
import { Orb } from './Orb';
import { QUICK_COMMANDS } from '../lib/brain';

export function HomeScreen({
  listening,
  thinking,
  avatarScale,
  onTapOrb,
  onQuick,
  reminderCount,
  timerCount,
}: {
  listening: boolean;
  thinking: boolean;
  avatarScale: number;
  onTapOrb: () => void;
  onQuick: (prompt: string) => void;
  reminderCount: number;
  timerCount: number;
}) {
  const status = listening ? 'Sun raha hoon… bolo' : thinking ? 'Soch raha hoon… ek second' : 'Namaste! Kya karu aapke liye?';
  return (
    <div className="flex-1 overflow-hidden flex flex-col items-center justify-center px-4 py-2">
      <Orb listening={listening} thinking={thinking} scale={avatarScale} onTap={onTapOrb} />

      <div className="mt-8 flex items-center gap-2">
        <span className={`w-1.5 h-1.5 rounded-full ${listening ? 'bg-cyan-300 animate-pulse' : thinking ? 'bg-violet-300 animate-pulse' : 'bg-indigo-400'}`} />
        <p className="text-xs md:text-sm font-medium text-white/70 text-center">{status}</p>
      </div>

      {/* reminder/timer quick summary */}
      {(reminderCount > 0 || timerCount > 0) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {timerCount > 0 && (
            <div className="glass rounded-full px-3 py-1 text-[10px] font-semibold text-cyan-200 flex items-center gap-1.5">
              <Icon name="Timer" size={12} /> {timerCount} timer
            </div>
          )}
          {reminderCount > 0 && (
            <div className="glass rounded-full px-3 py-1 text-[10px] font-semibold text-violet-200 flex items-center gap-1.5">
              <Icon name="Bell" size={12} /> {reminderCount} reminders
            </div>
          )}
        </div>
      )}

      <div className="mt-7 w-full max-w-md">
        <p className="text-[10px] uppercase tracking-[0.2em] text-white/30 font-bold mb-3 text-center">Quick actions</p>
        <div className="grid grid-cols-4 gap-2.5">
          {QUICK_COMMANDS.map((q) => (
            <button
              key={q.id}
              onClick={() => onQuick(q.prompt)}
              className="glass rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/30 to-violet-500/20 border border-white/10 flex items-center justify-center text-indigo-200">
                <Icon name={q.icon} size={18} />
              </div>
              <span className="text-[9px] font-semibold text-white/65">{q.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
