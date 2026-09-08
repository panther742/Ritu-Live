// PantherBrain — client-side intelligence for the Panther mobile assistant.
// It handles command parsing, reminders, timers, notes, weather, math,
// web actions, TTS, speech recognition and a tiny local knowledge base.

export type Tab = 'home' | 'chat' | 'tools' | 'settings';
export type ChatRole = 'user' | 'panther' | 'system';
export type MessageKind = 'chat' | 'reminder-set' | 'timer-set' | 'note-saved' | 'weather' | 'web' | 'math' | 'system';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  time: number;
  kind: MessageKind;
  meta?: Record<string, any>;
}

export interface Reminder {
  id: string;
  text: string;
  at: number;
  done: boolean;
}

export interface Timer {
  id: string;
  label: string;
  seconds: number;
  remaining: number;
  started: number;
  status: 'running' | 'paused' | 'done';
}

export interface Note {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface WeatherInfo {
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  condition: string;
  place: string;
}

export interface AppShortcut {
  id: string;
  label: string;
  hint: string;
  icon: string;
  url: string;
}

export interface QuickCommand {
  id: string;
  label: string;
  icon: string;
  prompt: string;
}

export interface TigerContext {
  voiceEnabled: boolean;
  wakeWord: boolean;
  haptics: boolean;
  avatarScale: number;
  language: 'hi' | 'en' | 'auto';
}

export interface ExecuteResult {
  text: string;
  kind: MessageKind;
  meta?: Record<string, any>;
  speak?: boolean;
}

export type Listener = () => void;

const uid = () => Math.random().toString(36).slice(2, 10);
const time = () => Date.now();

let brainSingleton: PantherBrain | null = null;
export function getBrain(): PantherBrain {
  if (!brainSingleton) brainSingleton = new PantherBrain();
  return brainSingleton;
}

export const QUICK_COMMANDS: QuickCommand[] = [
  { id: 'reminder', label: 'Reminder', icon: 'Bell', prompt: 'Reminder banao aaj shaam 7 baje dawai lena' },
  { id: 'timer', label: 'Timer', icon: 'Timer', prompt: '5 minute ka timer lagao' },
  { id: 'note', label: 'Note', icon: 'Note', prompt: 'Ek note likho: kal ka meeting 3 baje hai' },
  { id: 'weather', label: 'Weather', icon: 'CloudSun', prompt: 'Aaj ka weather batao' },
  { id: 'time', label: 'Time', icon: 'Clock', prompt: 'Time kya hua hai?' },
  { id: 'math', label: 'Math', icon: 'Calculator', prompt: '15 multiplied by 12', },
  { id: 'web', label: 'Search', icon: 'Search', prompt: 'DuckDuckGo par Panthers kaise laate hain search karo' },
  { id: 'talk', label: 'Voice', icon: 'Mic', prompt: 'Voice sun kar reply do' },
];

export const TIGER_SHORTCUTS: AppShortcut[] = [
  { id: 'youtube', label: 'YouTube', hint: 'Video / Gana chalao', icon: 'Youtube', url: 'https://www.youtube.com' },
  { id: 'whatsapp', label: 'WhatsApp', hint: 'Message bhejo', icon: 'MessageCircle', url: 'https://wa.me/' },
  { id: 'instagram', label: 'Instagram', hint: 'Reels / Photos', icon: 'Instagram', url: 'https://www.instagram.com' },
  { id: 'maps', label: 'Maps', hint: 'Directions', icon: 'MapPin', url: 'https://www.google.com/maps' },
  { id: 'gmail', label: 'Gmail', hint: 'Email', icon: 'Mail', url: 'https://mail.google.com' },
  { id: 'spotify', label: 'Spotify', hint: 'Music', icon: 'Music2', url: 'https://open.spotify.com' },
  { id: 'calls', label: 'Call', hint: 'Call dijiye', icon: 'Phone', url: 'tel:' },
  { id: 'photos', label: 'Photos', hint: 'Photos / Camera', icon: 'Camera', url: 'https://photos.google.com' },
];

const DEFAULT_NOTES: Note[] = [
  { id: uid(), title: 'Hello Panther', body: 'Aap mujhse bol kar kaam karwa sakte ho. Try: "Timer banao", "Reminder set karo", "Weather batao".', updatedAt: time() },
];

export class PantherBrain {
  private _messages: ChatMessage[] = [];
  private _reminders: Reminder[] = [];
  private _timers: Timer[] = [];
  private _notes: Note[] = [...DEFAULT_NOTES];
  private _weather: WeatherInfo | null = null;
  private _context: TigerContext = {
    voiceEnabled: true,
    wakeWord: true,
    haptics: true,
    avatarScale: 1,
    language: 'auto',
  };
  private _listeners: Listener[] = [];
  private _thinking = false;
  private _listening = false;
  private _recognition: any = null;
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private reminderTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.addMessage('panther', 'Namaste! Main Panther hoon. Bolo ya type karo — reminder, timer, note, weather, math, koi bhi kaam. 🐆', 'chat');
    this.startTimerLoop();
  }

  subscribe(l: Listener) {
    this._listeners.push(l);
    return () => {
      this._listeners = this._listeners.filter((x) => x !== l);
    };
  }

  private emit() {
    this._listeners.forEach((l) => l());
  }

  get thinking() {
    return this._thinking;
  }

  get listening() {
    return this._listening;
  }

  get messages() {
    return [...this._messages];
  }

  get reminders() {
    return [...this._reminders].sort((a, b) => a.at - b.at);
  }

  get timers() {
    return [...this._timers];
  }

  get notes() {
    return [...this._notes].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  get weather() {
    return this._weather;
  }

  get context() {
    return { ...this._context };
  }

  addMessage(role: ChatRole, text: string, kind: MessageKind = 'chat', meta?: Record<string, any>) {
    this._messages.push({ id: uid(), role, text, time: time(), kind, meta });
    this.emit();
  }

  toggleVoice() {
    this._context.voiceEnabled = !this._context.voiceEnabled;
    if (!this._context.voiceEnabled) this.stopVoice();
    this.emit();
  }

  toggleWakeWord() {
    this._context.wakeWord = !this._context.wakeWord;
    this.emit();
  }

  toggleHaptics() {
    this._context.haptics = !this._context.haptics;
    this.emit();
  }

  setAvatarScale(scale: number) {
    this._context.avatarScale = Math.min(1.2, Math.max(0.75, scale));
    this.emit();
  }

  setLanguage(lang: 'hi' | 'en' | 'auto') {
    this._context.language = lang;
    this.emit();
  }

  clearChat() {
    this._messages = [];
    this.addMessage('panther', 'Chat clear ho gayi. Main ready hoon.', 'chat');
  }

  resetAll() {
    this._reminders = [];
    this._timers = [];
    this._notes = [...DEFAULT_NOTES];
    this._messages = [];
    this.addMessage('panther', 'Sab reset ho gaya. Fresh start! 🐆', 'chat');
    this.emit();
  }

  private vibrate(ms = 20) {
    if (this._context.haptics && 'vibrate' in navigator) {
      try {
        navigator.vibrate(ms);
      } catch (_) {}
    }
  }

  private addUser(text: string) {
    this.addMessage('user', text, 'chat');
  }

  addPanther(text: string, kind: MessageKind = 'chat', meta?: Record<string, any>) {
    this.addMessage('panther', text, kind, meta);
    this.speak(text);
  }

  speak(text: string) {
    if (!this._context.voiceEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[🐆]+/g, ''));
      const voices = window.speechSynthesis.getVoices();
      const hindi = voices.find((v) => /^hi(-|_)?/i.test(v.lang));
      const bharatIn = voices.find((v) => /en-IN/i.test(v.lang));
      const preferred = this._context.language === 'hi' ? hindi : this._context.language === 'en' ? bharatIn || hindi : bharatIn || hindi;
      if (preferred) u.voice = preferred;
      u.rate = 1.03;
      u.pitch = 1.05;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  // ------------------------------------------------------------------ VOICE

  get isSpeechSupported() {
    return !!(window as any).SpeechRecognition || !!(window as any).webkitSpeechRecognition;
  }

  startVoice(onText: (text: string) => void) {
    if (!this.isSpeechSupported) {
      this.addPanther('Is browser me voice support nahi hai. Text likh kar bhej dijiye.', 'system');
      return;
    }
    if (this._recognition) {
      this.stopVoice();
      return;
    }
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.lang = this._context.language === 'hi' ? 'hi-IN' : this._context.language === 'en' ? 'en-IN' : 'hi-IN';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        this._listening = true;
        this.emit();
        this.vibrate(24);
      };
      rec.onresult = (event: any) => {
        let text = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          text += event.results[i][0]?.transcript || '';
        }
        if (text.trim()) onText(text.trim());
      };
      rec.onerror = (event: any) => {
        this._listening = false;
        if (event?.error === 'not-allowed') {
          this.addPanther('Mic permission nahi mili. Browser settings me mic allow karein.', 'system');
        } else if (event?.error !== 'no-speech') {
          this.addPanther('Voice samajh nahi aayi. Phir bolo ya text likho.', 'system');
        }
        this.emit();
      };
      rec.onend = () => {
        this._listening = false;
        this.emit();
        this._recognition = null;
      };
      this._recognition = rec;
      rec.start();
    } catch (e) {
      this._listening = false;
      this.addPanther('Voice start nahi ho paya. Text command try karein.', 'system');
      this.emit();
    }
  }

  stopVoice() {
    if (this._recognition) {
      try {
        this._recognition.stop();
      } catch (_) {}
      this._recognition = null;
    }
    this._listening = false;
    this.emit();
  }

  // ---------------------------------------------------------------- COMMANDS

  async executeText(raw: string) {
    const text = raw.trim();
    if (!text) return;
    this.addUser(text);
    this.vibrate(18);
    this._thinking = true;
    this.emit();

    await this.delay(280 + Math.random() * 320);

    const lower = text.toLowerCase();
    let result: ExecuteResult | null = null;

    try {
      if (await this.detectTimer(lower, text)) {
        result = { text: 'Timer set ho gaya. Main bata dunga jab time complete ho. ⏱', kind: 'timer-set', speak: true };
      } else if (await this.detectReminder(lower, text)) {
        result = { text: 'Reminder set ho gaya. Time aane par main reminder dunga. 🔔', kind: 'reminder-set', speak: true };
      } else if ((result = await this.detectNotes(text))) {
        // handled below
      } else if ((result = await this.detectWeather(lower))) {
        // handled below
      } else if ((result = this.detectMath(text))) {
        // handled below
      } else if ((result = this.detectTime(lower))) {
        // handled below
      } else if ((result = await this.detectWebAction(text))) {
        // handled below
      } else if ((result = await this.detectGreeting(lower))) {
        // handled below
      } else if ((result = await this.detectAI(text))) {
        // handled below
      } else {
        result = this.fallback(text);
      }
    } catch (e) {
      console.warn('[Panther] exec error', e);
      result = this.fallback(text);
    }

    this._thinking = false;
    if (result) {
      this.addPanther(result.text, result.kind, result.meta);
      if (result.kind === 'weather' && this._weather) {
        this.addMessage('panther', `📍 ${this._weather.place} • ${Math.round(this._weather.temp)}°C • ${this._weather.condition} • Humidity ${Math.round(this._weather.humidity)}% • Wind ${Math.round(this._weather.windSpeed)} km/h`, 'weather');
      }
    }
    this.emit();
  }

  private delay(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
  }

  private async detectTimer(lower: string, text: string): Promise<boolean> {
    const match = text.match(/(\d+)\s*(sec|secs|second|seconds|min|mins|minute|minutes|hour|hours|ghante|ghanta|मिनट|सेकंड|घंटे)/i);
    if (!match) return false;
    if (!/timer|timer lagao|banao|set|start|शुरू|लगाओ|टाइमर|pause करो|band karo/.test(lower)) return false;
    const value = parseInt(match[1], 10);
    const unit = match[2].toLowerCase();
    let seconds = value;
    if (unit.startsWith('hour') || unit.includes('घंट')) seconds = value * 3600;
    else if (unit.startsWith('min')) seconds = value * 60;
    const label = this.cleanTimerLabel(text);
    this._timers = [...this._timers, { id: uid(), label, seconds, remaining: 0, started: time(), status: 'running' }];
    this.emit();
    return true;
  }

  private cleanTimerLabel(text: string) {
    return text.replace(/\b\d+\s*(sec|secs|second|seconds|min|mins|minute|minutes|hour|hours|ghante|ghanta|मिनट|सेकंड|घंटे)\b/gi, '').replace(/timer|set|banao|lagao|ka|for/g, '').trim() || 'Timer';
  }

  private parseRelativeAt(text: string): { delayMs?: number; at?: number } {
    const lower = text.toLowerCase();
    let delayMs = 0;
    const numbers = text.match(/\d+/g)?.map(Number) || [];
    let minuteValue = 1;
    let hourValue = 0;
    let minuteLabel = 0;

    if (/in\s+\d+\s+min|minute\s+baad|\d+\s+minute\s+baad|\d+\s+min\s+baad|मिनट\s*बाद/.test(lower)) {
      minuteValue = numbers[0] || 1;
      delayMs += minuteValue * 60_000;
    } else if (/in\s+\d+\s+hour|hour\s+baad|\d+\s+ghante|\d+\s+hour|\d+\s+ghante\s+baad|घंटे\s*बाद/.test(lower)) {
      hourValue = numbers[0] || 1;
      delayMs += hourValue * 3_600_000;
    }

    const clock = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|baje|shaam|raat|subah|morning|evening|night)?/i);
    if (clock && (/(at|baje|by)\s+\d/i.test(lower) || /shaam|raat|subah/.test(lower) || /\d{1,2}\s*(am|pm)/i.test(text))) {
      let h = parseInt(clock[1], 10);
      let m = parseInt(clock[2] || '0', 10);
      const suffix = (clock[3] || '').toLowerCase();
      if (suffix.includes('pm') && h < 12) h += 12;
      if (suffix.includes('am') && h === 12) h = 0;
      if ((suffix.includes('shaam') || suffix.includes('evening')) && h < 12) h += 12;
      else if ((suffix.includes('raat') || suffix.includes('night')) && h < 12) h += 12;
      else if ((suffix.includes('subah') || suffix.includes('morning')) && h === 12) h = 0;
      const now = new Date();
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
      if (target.getTime() < now.getTime()) target.setDate(target.getDate() + 1);
      return { at: target.getTime() };
    }
    if (delayMs > 0) return { delayMs };
    return {};
  }

  private async detectReminder(lower: string, text: string): Promise<boolean> {
    if (!/reminder|yaad|yaad dila|दिला|याद/.test(lower)) return false;
    if (/show|list|dikha|dekh/.test(lower)) return false;
    const parsed = this.parseRelativeAt(text);
    let at = parsed.at || (parsed.delayMs ? time() + parsed.delayMs : time() + 15 * 60_000);
    const clean = text
      .replace(/reminder|remind me|yaad dilana|yaad dilao|yaad dila|को|के लिए|dila|मुझे याद/gi, '')
      .replace(/\d{1,2}(?::\d{2})?\s*(am|pm|baje|shaam|raat|subah|in|minute|minutes|hour|hours|min|sec|second|seconds|baad|ki|ke)\b/gi, ' ')
      .trim();
    const label = clean || 'Reminder';
    this._reminders = [...this._reminders, { id: uid(), text: label, at, done: false }];
    this.scheduleReminderAlerts();
    this.emit();
    return true;
  }

  private scheduleReminderAlerts() {
    if (this.reminderTimeout) clearTimeout(this.reminderTimeout);
    const upcoming = this._reminders.filter((r) => !r.done && r.at > time()).sort((a, b) => a.at - b.at)[0];
    if (!upcoming) return;
    const wait = Math.max(0, Math.min(upcoming.at - time(), 2_147_000_000));
    this.reminderTimeout = setTimeout(() => {
      const all = this._reminders.filter((r) => !r.done && r.at <= time());
      all.forEach((r) => {
        r.done = true;
        this.addMessage('system', `🔔 Reminder: ${r.text}`, 'reminder-set');
      });
      this.speak(`Reminder! ${all.map((r) => r.text).join(', ')}`);
      this.emit();
      this.scheduleReminderAlerts();
    }, wait);
  }

  private detectNotes(text: string): ExecuteResult | null {
    if (/^note|note\s*:/i.test(text)) {
      const title = text.replace(/^note\s*:/i, '').trim();
      const note = { id: uid(), title: title.slice(0, 40), body: title, updatedAt: time() };
      this._notes = [note, ...this._notes];
      this.emit();
      return { text: `Note save ho gaya: "${title}".`, kind: 'note-saved', speak: true };
    }
    const lower = text.toLowerCase();
    if (/note likho|note banao|note save|notes mein|note add|नोट लिखो/.test(lower)) {
      const body = text.replace(/note likho|note banao|note save|notes mein|note add|ke liye|का|नोट लिखो/gi, '').trim();
      if (body) {
        const note = { id: uid(), title: body.slice(0, 40), body, updatedAt: time() };
        this._notes = [note, ...this._notes];
        this.emit();
        return { text: `Note save ho gaya. 📝`, kind: 'note-saved', speak: true };
      }
    }
    return null;
  }

  private async detectWeather(lower: string): Promise<ExecuteResult | null> {
    if (!/weather|mausam|मौसम|temperature|barish|garmi|sardi|aaj kaisa/.test(lower)) return null;
    try {
      const pos = await this.getPosition();
      const data = await this.fetchWeather(pos.lat, pos.lon);
      this._weather = data;
      const main = `Aaj ${data.place} ka weather ${data.temp}°C hai. ${data.condition}.`;
      return { text: main, kind: 'weather', meta: data, speak: true };
    } catch (_) {
      return { text: 'Weather location nahi mili. Location permission on karein.', kind: 'system' };
    }
  }

  private getPosition(): Promise<{ lat: number; lon: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('No geolocation'));
      navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }), reject, { timeout: 7000 });
    });
  }

  private async fetchWeather(lat: number, lon: number): Promise<WeatherInfo> {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code`;
    const res = await fetch(url);
    const json = await res.json();
    const code = json?.current?.weather_code ?? 0;
    const condition = this.weatherCode(code);
    return {
      temp: json.current.temperature_2m,
      feelsLike: json.current.apparent_temperature,
      humidity: json.current.relative_humidity_2m,
      windSpeed: json.current.wind_speed_10m,
      condition,
      place: 'Aapki location',
    };
  }

  private weatherCode(code: number): string {
    if (code === 0) return 'Clear / Dhoop';
    if (code <= 3) return 'Partly cloudy';
    if (code <= 51) return 'Light rain / drizzle';
    if (code <= 67) return 'Rain / Barish';
    if (code <= 77) return 'Snow';
    if (code <= 82) return 'Showers';
    if (code <= 95) return 'Thunderstorm';
    return 'Cloudy / Badal';
  }

  private detectMath(text: string): ExecuteResult | null {
    const trimmed = text.trim();
    const expr = trimmed
      .replace(/x/g, '*')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/multiplied by/g, '*')
      .replace(/divided by/g, '/')
      .replace(/plus/g, '+')
      .replace(/minus/g, '-')
      .replace(/\s+/g, ' ');
    if (!/[+\-*/^%]|\bsq|square|root/.test(expr) && !/calculator|calculate|math|solve|hisab/.test(expr)) return null;
    const operatorsCount = (expr.match(/[+\-*/^%]/g) || []).length;
    if (operatorsCount === 0 && !/calculator|calculate|math|solve|hisab/.test(expr)) return null;

    const attempt = expr
      .replace(/\bplus\b/gi, '+')
      .replace(/\bminus\b/gi, '-')
      .replace(/\bmultiplied by\b/gi, '*')
      .replace(/\bdivided by\b/gi, '/')
      .replace(/\^/g, '**')
      .replace(/\bsquare root of\b/gi, 'sqrt(')
      .replace(/\bsqrt of\b/gi, 'sqrt(')
      .replace(/\bsquare of\b/gi, 'sq(')
      .replace(/\bsquare\b/gi, 'sq(')
      .replace(/calculator|calculate|math|solve|hisab|karo|karna|kije|ka|hi\b/gi, '')
      .trim();

    if (!/^[\d\s+\-*/().,]+$/.test(attempt)) return null;
    try {
      const value = new Function(`'use strict'; return (${attempt});`)();
      const display = typeof value === 'number' ? Number(value.toFixed(8)) : value;
      return { text: `Answer: ${display}`, kind: 'math', meta: { expression: attempt, result: String(value) }, speak: true };
    } catch (_) {
      return null;
    }
  }

  private detectTime(lower: string): ExecuteResult | null {
    if (!/time|samay|समय|kitne baje|kyu hua|batao/.test(lower)) return null;
    const now = new Date();
    const date = now.toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const current = now.toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    return { text: `${date}, abhi ${current} baje hain.`, kind: 'math' };
  }

  private async detectWebAction(text: string): Promise<ExecuteResult | null> {
    const lower = text.toLowerCase();
    if (/youtube|youtube pe|video|gana|song|music/.test(lower) && /chala|kholo|play|bajao|search|dikha|प्ले/.test(lower)) {
      const q = text.replace(/youtube|pe|par|play|kholo|chalao|bajao|song|gana|music|video|search|karo|का|करो|खोलो|चलाओ|बजाओ/gi, '').trim() || 'video';
      const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
      this.openUrl(url);
      return { text: `YouTube par "${q}" search karke khol raha hoon. ▶️`, kind: 'web', meta: { url }, speak: true };
    }
    if (/call|phone|dial|phir se call|kol/.test(lower)) {
      const num = text.match(/[0-9+\-]{7,}/);
      const url = `tel:${num ? num[0] : ''}`;
      this.openUrl(url);
      return { text: num ? `Calling ${num[0]}... 📞` : 'Number batao, jaise "call 9876543210".', kind: 'web', meta: { url }, speak: true };
    }
    if (/whatsapp/.test(lower)) {
      const num = text.match(/[0-9]{10}/);
      const q = text.match(/to\s+(\w+)/)?.[1] ?? '';
      const url = `${q ? `https://wa.me/?text=${encodeURIComponent('Hi ' + q)}` : 'https://wa.me/'}`;
      this.openUrl(url);
      return { text: 'WhatsApp khol raha hoon. 💬', kind: 'web', meta: { url }, speak: false };
    }
    if (/instagram/.test(lower)) {
      this.openUrl('https://www.instagram.com');
      return { text: 'Instagram khol raha hoon. 📸', kind: 'web', speak: false };
    }
    if (/maps|location|navigate|direction/.test(lower)) {
      const q = text.replace(/map|maps|location|navigate|direction|par|pe|ka|kholo|karo|दिखाओ|खोलो/gi, '').trim();
      const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || 'New Delhi')}`;
      this.openUrl(url);
      return { text: 'Maps khol raha hoon. 🗺️', kind: 'web', meta: { url }, speak: false };
    }
    if (/search|search karo|google|duckduckgo|dhund|खोज/.test(lower)) {
      const q = text.replace(/search|search karo|google|duckduckgo|par|pe|ki|ke liye|kholo|karo|दो|करो|खोजो|ढूंढो/gi, '').trim();
      const url = `https://duckduckgo.com/?q=${encodeURIComponent(q || text)}`;
      this.openUrl(url);
      return { text: q ? `Looking for "${q}"... 🔍` : 'Search khol raha hoon. 🔍', kind: 'web', meta: { url }, speak: true };
    }
    if (/google/.test(lower) && /open|kholo/.test(lower)) {
      this.openUrl('https://www.google.com');
      return { text: 'Google khol raha hoon. 🌐', kind: 'web', speak: false };
    }
    if (/spotify|music/.test(lower) && /open|kholo|chalao/.test(lower)) {
      this.openUrl('https://open.spotify.com');
      return { text: 'Spotify khol raha hoon. 🎧', kind: 'web', speak: false };
    }

    // generic open website
    const urlMatch = text.match(/https?:\/\/[^\s]+/);
    if (urlMatch) {
      this.openUrl(urlMatch[0]);
      return { text: 'Website open kar raha hoon. 🌐', kind: 'web', meta: { url: urlMatch[0] }, speak: false };
    }

    // open app names
    const appMap: Record<string, string> = {
      gmail: 'https://mail.google.com',
      maps: 'https://www.google.com/maps',
      instagram: 'https://www.instagram.com',
      whatsapp: 'https://wa.me/',
      youtube: 'https://www.youtube.com',
      camera: 'https://photos.google.com',
      photos: 'https://photos.google.com',
    };
    for (const key of Object.keys(appMap)) {
      if (lower.includes(key) && /open|kholo|khole|start|चलाओ|खोलो/.test(lower)) {
        this.openUrl(appMap[key]);
        return { text: `${key} app khol raha hoon.`, kind: 'web', speak: false };
      }
    }
    return null;
  }

  private openUrl(url: string) {
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } catch (_) {}
  }

  private async detectGreeting(lower: string): Promise<ExecuteResult | null> {
    if (/^(hi|hey|hello|namaste|namaskar|yo|hola)\b/.test(lower) || /namaste|namaskar|kaise ho|kya kar rahe/.test(lower)) {
      return { text: 'Namaste! Main Panther hoon. Bolo, kasam se har kaam ke liye ready hoon. 🐆', kind: 'chat', speak: true };
    }
    if (/thank|dhanyavad|shukriya|धन्यवाद/.test(lower)) {
      return { text: 'Koi baat nahi! Aapki madad karke khushi hui. 😊', kind: 'chat', speak: true };
    }
    if (/who are you|tum kaun|tum kya|intro|aap kaun/.test(lower)) {
      return { text: 'Main Panther hoon — aapka mobile AI assistant. Reminder, timer, notes, weather, math, web, YouTube, sab kuch kar sakta hoon.', kind: 'chat', speak: true };
    }
    if (/help|madad|kya kar|features|commands/.test(lower)) {
      return { text: 'Mujhse bolo: "Timer banao", "Reminder set karo", "Note likho", "Weather batao", "15 * 12", "Call karo", "YouTube par song chalao".', kind: 'chat', speak: false };
    }
    return null;
  }

  private async detectAI(text: string): Promise<ExecuteResult | null> {
    try {
      const history = this._messages
        .slice(-8)
        .filter((m) => m.role === 'user' || m.role === 'panther')
        .map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: m.text }));
      const res = await fetch('/api/panther/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, history }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.success && typeof json.reply === 'string' && json.reply.trim()) {
        return { text: json.reply.trim(), kind: 'chat', speak: true };
      }
    } catch (_) {
      // Offline / no backend — fall back to local reply.
    }
    return null;
  }

  private fallback(text: string): ExecuteResult {
    if (/reminders|reminder list|yaad dilao|dikhao/.test(text.toLowerCase())) {
      const list = this._reminders.filter((r) => !r.done);
      if (!list.length) return { text: 'Koi active reminder nahi hai. Naya reminder banao!', kind: 'chat', speak: true };
      const items = list.map((r) => ({ title: r.text, value: new Date(r.at).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }) }));
      return { text: 'Aapke reminders:', kind: 'system', meta: { items } };
    }
    if (/notes|note list|dikhao/.test(text.toLowerCase())) {
      const items = this.notes.slice(0, 5).map((n) => ({ title: n.title, value: new Date(n.updatedAt).toLocaleDateString() }));
      return { text: 'Aapke notes:', kind: 'system', meta: { items } };
    }
    if (/timers|timer list|dikhao/.test(text.toLowerCase())) {
      const items = this.timers.map((t) => ({ title: t.label || 'Timer', value: this.formatRemaining(t) }));
      return { text: 'Active timers:', kind: 'system', meta: { items } };
    }
    return {
      text: 'Main samajh gaya! Is command ko main abhi execute nahi kar sakta, lekin ye ideas hain: timer, reminder, note, weather, math, YouTube, call, WhatsApp, search. Kuch aur batao. 🐆',
      kind: 'chat',
      speak: true,
    };
  }

  formatRemaining(t: Timer) {
    const left = t.status === 'running' ? Math.max(0, t.seconds - Math.floor((time() - t.started) / 1000)) : t.remaining;
    const m = Math.floor(left / 60);
    const s = left % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  private startTimerLoop() {
    if (this.timerInterval) return;
    this.timerInterval = setInterval(() => {
      const active = this._timers.filter((t) => t.status === 'running');
      const now = time();
      let changed = false;
      active.forEach((t) => {
        const elapsed = Math.floor((now - t.started) / 1000);
        if (elapsed >= t.seconds) {
          t.status = 'done';
          t.remaining = 0;
          changed = true;
          const label = t.label || 'Timer';
          this.addMessage('system', `⏰ Timer complete: ${label}`, 'timer-set');
          this.speak(`Timer complete! ${label}`);
          this.vibrate(80);
        } else {
          t.remaining = t.seconds - elapsed;
          changed = true;
        }
      });
      if (changed) this.emit();
    }, 1000);
  }

  toggleTimer(id: string) {
    const t = this._timers.find((x) => x.id === id);
    if (!t) return;
    if (t.status === 'running') {
      t.remaining = Math.max(0, t.seconds - Math.floor((time() - t.started) / 1000));
      t.status = 'paused';
      t.started = time() - 0;
      t.seconds = t.remaining;
    } else if (t.status === 'paused') {
      t.status = 'running';
      t.started = time();
      t.seconds = Math.max(1, t.remaining);
      t.remaining = t.seconds;
    } else {
      this._timers = this._timers.filter((x) => x.id !== id);
    }
    this.emit();
  }

  cancelTimer(id: string) {
    this._timers = this._timers.filter((x) => x.id !== id);
    this.emit();
  }

  toggleReminder(id: string) {
    const r = this._reminders.find((x) => x.id === id);
    if (r) r.done = !r.done;
    this.emit();
  }

  addNote(title: string, body = '') {
    if (!title.trim()) return;
    this._notes = [{ id: uid(), title: title.trim(), body: body.trim() || title.trim(), updatedAt: time() }, ...this._notes];
    this.emit();
  }

  deleteNote(id: string) {
    this._notes = this._notes.filter((n) => n.id !== id);
    this.emit();
  }
}
