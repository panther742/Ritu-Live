import { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

export function PantherHeader({ online, listening }: { online: boolean; listening: boolean }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);

  const time = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="safe-top px-4 pt-2 pb-3 flex items-center justify-between z-30">
      <div className="flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-900/40">
          <div className="w-5 h-5 rounded-full border-2 border-white/80 border-t-transparent animate-spin-slow" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-extrabold tracking-[0.22em] text-white">PANTHER</p>
          <p className="text-[10px] text-white/45">{date}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          className={`flex items-center gap-1.5 glass rounded-full px-3 py-1.5 text-[10px] font-semibold ${
            online ? 'text-emerald-200' : 'text-amber-200'
          }`}
        >
          {online ? <Wifi size={12} /> : <WifiOff size={12} />}
          <span>{online ? 'Online' : 'Offline'}</span>
        </div>
        <div className="text-right leading-tight">
          <p className={`text-xs font-bold ${listening ? 'text-cyan-200' : 'text-white'}`}>{time}</p>
          <p className="text-[9px] text-white/40">{listening ? 'Listening…' : 'Ready'}</p>
        </div>
      </div>
    </header>
  );
}
