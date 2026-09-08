import { Home, MessageCircle, Grid3x3, Settings } from 'lucide-react';
import type { Tab } from '../lib/brain';

const items: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
  { id: 'tools', label: 'Tools', icon: Grid3x3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function BottomNav({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="shrink-0 px-3 pb-2 safe-bottom">
      <div className="glass rounded-2xl p-1.5 flex justify-around shadow-2xl shadow-black/50">
        {items.map((it) => {
          const active = current === it.id;
          const Icon = it.icon;
          return (
            <button
              key={it.id}
              onClick={() => onChange(it.id)}
              className={`relative flex flex-col items-center gap-1 px-4 py-2 rounded-xl transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-white/35'
              }`}
            >
              {active && (
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500/25 to-violet-500/15 border border-indigo-400/25" />
              )}
              <Icon size={19} className="relative z-10" />
              <span className={`relative z-10 text-[9px] font-semibold ${active ? 'text-indigo-100' : ''}`}>{it.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
