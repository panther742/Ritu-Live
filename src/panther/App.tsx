import { useEffect, useMemo, useState } from 'react';
import { getBrain, TIGER_SHORTCUTS, type AppShortcut, type Tab } from './lib/brain';
import { PantherHeader } from './components/PantherHeader';
import { BottomNav } from './components/BottomNav';
import { CommandBar } from './components/CommandBar';
import { HomeScreen } from './components/HomeScreen';
import { ChatScreen } from './components/ChatScreen';
import { ToolsScreen } from './components/ToolsScreen';
import { SettingsScreen } from './components/SettingsScreen';

export default function App() {
  const brain = getBrain();

  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<Tab>('home');
  const [draft, setDraft] = useState('');
  const [online, setOnline] = useState<boolean>(() => navigator.onLine);

  useEffect(() => {
    const unsub = brain.subscribe(() => setVersion((v) => v + 1));
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [brain]);

  const messages = useMemo(() => brain.messages, [brain, version]);
  const reminders = useMemo(() => brain.reminders, [brain, version]);
  const timers = useMemo(() => brain.timers, [brain, version]);
  const notes = useMemo(() => brain.notes, [brain, version]);
  const context = useMemo(() => brain.context, [brain, version]);
  const thinking = brain.thinking;
  const listening = brain.listening;
  const micSupported = brain.isSpeechSupported;

  const send = (text = draft) => {
    const value = text.trim();
    setDraft('');
    if (!value) return;
    brain.stopVoice();
    brain.executeText(value);
    if (tab !== 'chat') setTab('chat');
  };

  const sendQuick = (prompt: string) => {
    send(prompt);
  };

  const handleMic = () => {
    if (listening) {
      brain.stopVoice();
      return;
    }
    brain.startVoice((text) => {
      setDraft(text);
      if (text.trim()) {
        send(text);
      }
    });
  };

  const openShortcut = (s: AppShortcut) => {
    if (s.id === 'calls') {
      brain.addPanther('Number batao, jaise "call 9876543210". Mudde hue main call kar dunga. 📞', 'system');
      return;
    }
    const a = document.createElement('a');
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#05060a] text-white flex flex-col">
      {/* ambient glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-24 -left-20 w-72 h-72 bg-indigo-600/20 blur-[100px] rounded-full" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-cyan-500/10 blur-[110px] rounded-full" />
        <div className="absolute top-1/3 right-1/4 w-48 h-48 bg-violet-600/10 blur-[90px] rounded-full" />
      </div>

      <PantherHeader online={online} listening={listening} />

      <main className="relative z-10 flex-1 flex flex-col min-h-0">
        {tab === 'home' && (
          <HomeScreen
            listening={listening}
            thinking={thinking}
            avatarScale={context.avatarScale}
            onTapOrb={handleMic}
            onQuick={sendQuick}
            reminderCount={reminders.filter((r) => !r.done).length}
            timerCount={timers.filter((t) => t.status === 'running').length}
          />
        )}
        {tab === 'chat' && <ChatScreen messages={messages} thinking={thinking} />}
        {tab === 'tools' && (
          <ToolsScreen
            reminders={reminders}
            timers={timers}
            notes={notes}
            shortcuts={TIGER_SHORTCUTS}
            onToggleReminder={(id) => brain.toggleReminder(id)}
            onToggleTimer={(id) => brain.toggleTimer(id)}
            onCancelTimer={(id) => brain.cancelTimer(id)}
            onAddNote={(title, body) => brain.addNote(title, body)}
            onDeleteNote={(id) => brain.deleteNote(id)}
            onOpenShortcut={openShortcut}
          />
        )}
        {tab === 'settings' && (
          <SettingsScreen
            context={context}
            onToggleVoice={() => brain.toggleVoice()}
            onToggleWakeWord={() => brain.toggleWakeWord()}
            onToggleHaptics={() => brain.toggleHaptics()}
            onScale={(s) => brain.setAvatarScale(s)}
            onLanguage={(l) => brain.setLanguage(l)}
            onClearChat={() => brain.clearChat()}
            onReset={() => brain.resetAll()}
          />
        )}
      </main>

      <div className="relative z-20">
        <CommandBar
          value={draft}
          onChange={setDraft}
          onSend={() => send()}
          onMic={handleMic}
          listening={listening}
          micSupported={micSupported}
        />
        <BottomNav current={tab} onChange={setTab} />
      </div>
    </div>
  );
}
