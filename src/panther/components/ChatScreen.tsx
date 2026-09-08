import { useEffect, useRef } from 'react';
import { CheckCheck, Sparkles, User } from 'lucide-react';
import type { ChatMessage } from '../lib/brain';
import { Icon } from './Icons';

export function ChatScreen({ messages, thinking }: { messages: ChatMessage[]; thinking: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, thinking]);

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-4 pt-2 pb-6">
      <div className="max-w-2xl mx-auto space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-up`}>
            {m.role === 'panther' && (
              <div className="w-7 h-7 mt-1 mr-2 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shrink-0">
                <Sparkles size={13} />
              </div>
            )}
            <div className={`max-w-[82%] ${m.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
              <div
                className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-gradient-to-br from-indigo-500/70 to-violet-600/60 text-white rounded-br-md'
                    : m.kind === 'system'
                      ? 'bg-amber-500/10 border border-amber-400/20 text-amber-100 rounded-bl-md'
                      : 'glass text-white/90 rounded-bl-md'
                }`}
              >
                {m.text}
              </div>

              {m.meta && Array.isArray((m.meta as any).items) && (
                <div className="mt-1.5 w-full space-y-1.5">
                  {((m.meta as any).items as { title: string; value: string }[]).map((it, i) => (
                    <div key={i} className="compact glass rounded-xl px-3 py-2 flex items-center justify-between gap-3">
                      <span className="text-[11px] text-white/80 truncate">{it.title}</span>
                      <span className="text-[10px] text-indigo-300 font-semibold shrink-0">{it.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {m.kind === 'weather' && m.meta && (
                <div className="mt-1.5 compact glass rounded-xl px-3 py-2 flex items-center gap-2">
                  <Icon name="CloudSun" size={14} className="text-cyan-300" />
                  <span className="text-[10px] text-white/70">
                    {Math.round(Number((m.meta as any).temp))}°C • {(m.meta as any).condition} • Wind {(m.meta as any).windSpeed} km/h
                  </span>
                </div>
              )}

              {(m.kind === 'web' || m.kind === 'math' || m.kind === 'timer-set' || m.kind === 'reminder-set' || m.kind === 'note-saved') && (
                <div className="mt-1 text-[9px] text-white/35 uppercase tracking-wider flex items-center gap-1">
                  <Icon name={m.kind === 'web' ? 'ExternalLink' : m.kind === 'math' ? 'Calculator' : m.kind === 'note-saved' ? 'Notebook' : m.kind === 'timer-set' ? 'Timer' : 'Bell'} size={11} />
                  {m.kind.replace('-set', '').replace('-saved', '')}
                </div>
              )}

              <span className="mt-1 text-[9px] text-white/30 flex items-center gap-1">
                {new Date(m.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                {m.role === 'user' && <CheckCheck size={11} className="text-cyan-300/80" />}
              </span>
            </div>
            {m.role === 'user' && (
              <div className="w-7 h-7 mt-1 ml-2 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-white/60 shrink-0">
                <User size={13} />
              </div>
            )}
          </div>
        ))}

        {thinking && (
          <div className="flex justify-start animate-fade-up">
            <div className="w-7 h-7 mt-1 mr-2 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shrink-0">
              <Sparkles size={13} />
            </div>
            <div className="glass rounded-2xl rounded-bl-md px-4 py-3 flex gap-1">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
