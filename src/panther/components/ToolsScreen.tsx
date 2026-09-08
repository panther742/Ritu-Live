import { useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Icon } from './Icons';
import type { Note, Reminder, Timer, AppShortcut } from '../lib/brain';
import { TIGER_SHORTCUTS } from '../lib/brain';

export function ToolsScreen({
  reminders,
  timers,
  notes,
  shortcuts,
  onToggleReminder,
  onToggleTimer,
  onCancelTimer,
  onAddNote,
  onDeleteNote,
  onOpenShortcut,
}: {
  reminders: Reminder[];
  timers: Timer[];
  notes: Note[];
  shortcuts: AppShortcut[];
  onToggleReminder: (id: string) => void;
  onToggleTimer: (id: string) => void;
  onCancelTimer: (id: string) => void;
  onAddNote: (title: string, body: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenShortcut: (s: AppShortcut) => void;
}) {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-2 pb-6">
      <div className="max-w-2xl mx-auto space-y-5">
        <Section title="Reminders" count={reminders.length}>
          {reminders.length === 0 && <Empty text="Koi reminder nahi. Bolo: reminder banao..." />}
          {reminders.slice(0, 8).map((r) => (
            <button
              key={r.id}
              onClick={() => onToggleReminder(r.id)}
              className="w-full compact glass rounded-2xl px-4 py-3 flex items-center gap-3 text-left cursor-pointer"
            >
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                  r.done ? 'bg-emerald-400 border-emerald-400 text-black' : 'border-white/30'
                }`}
              >
                {r.done && <span className="text-[11px]">✓</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-medium truncate ${r.done ? 'line-through text-white/35' : 'text-white/85'}`}>{r.text}</p>
                <p className="text-[9px] text-white/35">
                  {new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} •{' '}
                  {new Date(r.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <Icon name="ChevronRight" size={15} className="text-white/25" />
            </button>
          ))}
        </Section>

        <Section title="Timers" count={timers.length}>
          {timers.length === 0 && <Empty text="Koi timer nahi. Bolo: 5 minute ka timer lagao" />}
          {timers.map((t) => (
            <div key={t.id} className="compact glass rounded-2xl px-4 py-3 flex items-center gap-3">
              <button
                onClick={() => onToggleTimer(t.id)}
                className="flex-1 text-left cursor-pointer"
              >
                <p className="text-xs font-medium text-white/85 truncate">{t.label || 'Timer'}</p>
                <p className={`font-mono text-base font-bold ${t.status === 'done' ? 'text-emerald-300' : t.status === 'running' ? 'text-cyan-200' : 'text-amber-200'}`}>
                  {t.status === 'done' ? 'Done' : t.status === 'running' ? formatRemaining(t) : formatRemaining(t) + ' (paused)'}
                </p>
              </button>
              <button
                onClick={() => onToggleTimer(t.id)}
                className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/70 cursor-pointer"
                aria-label={t.status === 'running' ? 'Pause' : 'Play'}
              >
                <Icon name={t.status === 'running' ? 'Pause' : t.status === 'done' ? 'RefreshCw' : 'Play'} size={16} />
              </button>
              <button
                onClick={() => onCancelTimer(t.id)}
                className="w-9 h-9 rounded-xl bg-rose-500/10 border border-rose-400/20 flex items-center justify-center text-rose-300 cursor-pointer"
                aria-label="Delete timer"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </Section>

        <Section title="Notes" count={notes.length}>
          <div className="compact glass rounded-2xl p-3 space-y-2">
            <input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note ka title..."
              className="w-full bg-transparent text-sm text-white placeholder-white/30 outline-none"
            />
            <input
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Detail (optional)"
              className="w-full bg-transparent text-xs text-white/70 placeholder-white/25 outline-none"
            />
            <button
              onClick={() => {
                if (noteTitle.trim()) {
                  onAddNote(noteTitle, noteBody);
                  setNoteTitle('');
                  setNoteBody('');
                }
              }}
              className="w-full rounded-xl bg-indigo-500/20 border border-indigo-400/25 text-indigo-100 text-xs font-semibold py-2 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Add note
            </button>
          </div>
          {notes.map((n) => (
            <div key={n.id} className="compact glass rounded-2xl px-4 py-3 flex items-start gap-3">
              <Icon name="Notebook" size={16} className="mt-0.5 text-violet-300 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-white/85 truncate">{n.title}</p>
                <p className="text-[10px] text-white/45 line-clamp-2">{n.body}</p>
              </div>
              <button
                onClick={() => onDeleteNote(n.id)}
                className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/35 cursor-pointer"
                aria-label="Delete note"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </Section>

        <Section title="App Shortcuts" count={shortcuts.length}>
          <div className="grid grid-cols-4 gap-2">
            {shortcuts.map((s) => (
              <button
                key={s.id}
                onClick={() => onOpenShortcut(s)}
                className="compact glass rounded-2xl p-3 flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/30 to-cyan-500/20 border border-white/10 flex items-center justify-center text-indigo-200">
                  <Icon name={s.icon} size={18} />
                </div>
                <span className="text-[9px] font-semibold text-white/70">{s.label}</span>
              </button>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

function formatRemaining(t: Timer) {
  if (t.status === 'done') return '00:00';
  if (t.status === 'paused') {
    const m = Math.floor(t.remaining / 60);
    const s = t.remaining % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  const left = Math.max(0, t.seconds - Math.floor((Date.now() - t.started) / 1000));
  const m = Math.floor(left / 60);
  const s = left % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">{title}</h2>
        {count !== undefined && <span className="text-[10px] text-white/35">{count}</span>}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-center text-xs text-white/30 py-4">{text}</p>;
}
