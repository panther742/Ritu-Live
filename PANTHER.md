# Panther — Mobile AI Assistant 🐆

Panther is a **mobile-first AI assistant app**. It has a proper app-style UI (bottom navigation, chat, tools, settings), voice + text input, and works offline-ish in the browser so you can add it to your phone home screen as a PWA.

Built with React + Vite + Tailwind CSS. The main URL now serves Panther. Older desktop-focused Ritu code still lives in the repo but is no longer the welcome screen.

---

## ✨ Features

- **Voice assistant** — tap the orb and talk. Uses the browser's Speech-to-Text + SpeechSynthesis.
- **Chat** — a clean chat screen with Panther replies, typing indicator, and timestamps.
- **Reminders** — "Reminder banao aaj shaam 7 baje dawai lena"
- **Timers** — "5 minute ka timer lagao"
- **Notes** — "Note likho: kal ka meeting 3 baje hai"
- **Weather** — "Aaj ka weather batao" (uses your location)
- **Math** — "15 multiplied by 12" or "225 / 5"
- **Time & date** — "Time kya hua hai"
- **Web / apps** — YouTube, Google, DuckDuckGo, Instagram, WhatsApp, Maps, Gmail, Spotify, calls
- **App shortcuts** — quick launchers for YouTube, WhatsApp, Instagram, Maps, Gmail, Spotify, Calls, Photos
- **PWA** — installable with app icon, splash theme, service worker, and manifest.

---

## ▶️ Run locally

```bash
npm install
npm run dev
```

Then open `http://localhost:3000`.

Production:

```bash
npm run build
npm run start
```

---

## 📱 Try these commands

| Say / type | Panther does |
|---|---|
| `Timer banao 5 minute ka` | Sets a 5-minute countdown timer |
| `Reminder banao shaam 7 baje dawai lena` | Sets a reminder |
| `Note likho: kal meeting 3 baje hai` | Saves a note |
| `Mausam batao` | Shows weather |
| `15 * 12` or `calculate 200 + 45` | Does math |
| `YouTube par Kesariya chalao` | Opens YouTube search |
| `DuckDuckGo par Panthers search karo` | Opens web search |
| `WhatsApp kholo` | Opens WhatsApp |
| `call 9876543210` | Opens the phone dialer |
| `Help` / `Commands` | Shows all supported commands |

---

## 🗂 Project structure

```
index.html                    → Panther PWA entry
src/panther/
  App.tsx                     → Main app shell (tabs, state, commands)
  index.css                   → Panther styles
  lib/brain.ts                → PantherBrain (commands, timers, reminders, weather, TTS, voice)
  components/
    PantherHeader.tsx         → Top app bar
    HomeScreen.tsx            → Orb + quick actions
    ChatScreen.tsx            → Chat UI
    ToolsScreen.tsx           → Reminders, timers, notes, app shortcuts
    SettingsScreen.tsx        → Voice / wake word / haptics / language / reset
    CommandBar.tsx            → Bottom command input + mic
    BottomNav.tsx             → Mobile bottom navigation
public/
  panther-manifest.webmanifest → PWA manifest
  panther-sw.js               → Offline service worker
  icons/                      → Panther app icons
```

---

## 🔒 Notes

- Voice and weather need browser permission (microphone / location).
- The app works fully with local commands even without a Gemini API key. For rich open-ended conversations, set `GEMINI_API_KEY` in `.env` — Panther will call `/api/panther/chat` as a fallback for questions it doesn't handle locally.
- All personal data (reminders, timers, notes) stays on your device until you reset it.
