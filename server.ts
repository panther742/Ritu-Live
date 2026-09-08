import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, Type, FunctionDeclaration } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'openApplication',
    description: 'Launches a Windows desktop application (e.g. Photoshop, Chrome, VS Code, Notepad, Calculator, File Explorer, Spotify, Discord, Telegram, WhatsApp). Only succeeds if native desktop bridge is connected and application exists.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: 'Name of the desktop application (e.g. Photoshop, Chrome, VS Code, Notepad, Calculator, Spotify, Discord, WhatsApp, Telegram, File Explorer)',
        },
        query: {
          type: Type.STRING,
          description: 'Optional file or search query parameter',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'openFile',
    description: 'Opens a specific local file on the Windows desktop filesystem.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filePath: {
          type: Type.STRING,
          description: 'Full path of the file to open (e.g. C:\\Users\\User\\Documents\\design.psd)',
        },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'openFolder',
    description: 'Opens a Windows folder (Desktop, Downloads, Documents, Pictures, Videos, Music) or custom path in File Explorer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        folderName: {
          type: Type.STRING,
          description: 'Folder name: "Desktop", "Downloads", "Documents", "Pictures", "Videos", "Music"',
        },
        folderPath: {
          type: Type.STRING,
          description: 'Optional custom folder path',
        },
      },
    },
  },
  {
    name: 'openWebsite',
    description: 'Opens a website URL in the user\'s web browser.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'The web address or URL to open',
        },
        title: {
          type: Type.STRING,
          description: 'Title or name of the website',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'playYouTubeMusic',
    description: 'Searches YouTube or YouTube Music for a specific song, artist, album, track, or music query, opens the most relevant official result, and starts playback. Supports relative context like "first wala" or "song 1".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        song: {
          type: Type.STRING,
          description: 'The song title, track name, or music topic to play (e.g. "Tum Hi Ho", "Kesariya", "Shape of You", "first wala", "relaxing music", "latest Punjabi song")',
        },
        artist: {
          type: Type.STRING,
          description: 'Optional singer, artist, or band name (e.g. "Arijit Singh", "Pritam", "Ed Sheeran", "Diljit Dosanjh")',
        },
        searchQuery: {
          type: Type.STRING,
          description: 'Optional custom full YouTube search query',
        },
      },
      required: ['song'],
    },
  },
  {
    name: 'searchYouTube',
    description: 'Searches YouTube for videos, songs, artists, tutorials, or queries and remembers context.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'The search query to look up on YouTube',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'getBookmarks',
    description: 'Retrieves the list of saved browser bookmarks.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'openBookmark',
    description: 'Opens a bookmarked website by ordinal/index (e.g. "first", 1, "2nd") or title name (e.g. "Google", "GitHub").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        identifier: {
          type: Type.STRING,
          description: 'Index (e.g. "1", "first", "2") or name of the bookmark (e.g. "Google", "YouTube", "GitHub")',
        },
      },
    },
  },
  {
    name: 'closeApplication',
    description: 'Closes or terminates a running desktop application (e.g. Photoshop, Chrome, Spotify, Notepad, Calculator, VS Code).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: 'Name of the application to close (e.g. "photoshop", "chrome", "spotify", "notepad")',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'clickMouse',
    description: 'Clicks the mouse at current position or specified coordinates/button (left, right, double).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        button: {
          type: Type.STRING,
          description: 'Mouse button: "left", "right", or "double"',
        },
        x: {
          type: Type.NUMBER,
          description: 'Optional X coordinate',
        },
        y: {
          type: Type.NUMBER,
          description: 'Optional Y coordinate',
        },
      },
    },
  },
  {
    name: 'moveMouse',
    description: 'Moves the mouse cursor to specific screen coordinates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        x: {
          type: Type.NUMBER,
          description: 'X coordinate on screen',
        },
        y: {
          type: Type.NUMBER,
          description: 'Y coordinate on screen',
        },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'typeText',
    description: 'Types text into the active Windows application or input box.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'The text string to type',
        },
        pressEnter: {
          type: Type.BOOLEAN,
          description: 'Whether to press Enter after typing',
        },
      },
      required: ['text'],
    },
  },
  {
    name: 'pressKey',
    description: 'Presses a keyboard key or hotkey combination (e.g. "Enter", "Space", "Escape", "Tab", "k", "ctrl+s", "alt+f4", "ctrl+w").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: 'Key or shortcut combination (e.g. "enter", "space", "escape", "tab", "k", "ctrl+s", "alt+f4", "ctrl+w", "media_play_pause")',
        },
      },
      required: ['key'],
    },
  },
  {
    name: 'mediaControl',
    description: 'Controls Windows desktop media playback (play, pause, stop, resume, toggle, next track, previous track, mute, unmute, volume_up, volume_down).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'Action: "play", "pause", "stop", "resume", "toggle", "next", "previous", "mute", "unmute", "volume_up", "volume_down"',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'adjustVolume',
    description: 'Adjusts Windows system volume up, down, or mutes it.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: {
          type: Type.STRING,
          description: 'Direction to adjust: "up", "down", or "mute"',
        },
        steps: {
          type: Type.NUMBER,
          description: 'Number of volume steps (default: 5)',
        },
      },
      required: ['direction'],
    },
  },
  {
    name: 'browserNavigate',
    description: 'Controls browser navigation (back, forward, reload/refresh, new tab, close tab, scroll down, scroll up).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'Navigation action: "back", "forward", "refresh", "new_tab", "close_tab", "scroll_down", "scroll_up"',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'searchFiles',
    description: 'Searches for files on Windows by filename or extension.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Filename or search query',
        },
        folder: {
          type: Type.STRING,
          description: 'Optional folder to search in (e.g. "Downloads", "Documents")',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'inspectScreen',
    description: 'Captures the current desktop screen on-demand and visually understands what is open: active applications, visible windows, browser tabs, video players, dialog boxes, UI buttons, and text.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        focusArea: {
          type: Type.STRING,
          description: 'Optional focus area e.g. "active window", "youtube player", "photoshop tools", "error dialog", or "entire screen"',
        },
      },
    },
  },
  {
    name: 'locateAndClickOnScreen',
    description: 'Visually locates a target UI element, button, link, search box, video thumbnail, icon, or menu on the current desktop screen and executes a real mouse click at the calculated coordinates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetDescription: {
          type: Type.STRING,
          description: 'Description of the UI element to locate and click (e.g. "Photoshop brush tool on left toolbar", "First YouTube video search result", "Play button in video player", "Search box", "Close icon in top right")',
        },
        buttonType: {
          type: Type.STRING,
          description: 'Optional mouse click button: "left" (default), "right", or "double"',
        },
        expectedAction: {
          type: Type.STRING,
          description: 'Optional expected result after clicking (e.g. "open video", "select brush", "submit form")',
        },
      },
      required: ['targetDescription'],
    },
  },
  {
    name: 'visualYouTubePlay',
    description: 'Executes the complete screen-aware visual YouTube workflow: searches or opens the video, captures screen, visually locates the correct song video thumbnail, clicks it, locates and verifies the Play button, and verifies playback state.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        song: {
          type: Type.STRING,
          description: 'Song title or name to search, locate, and visually play (e.g. "Apna Bana Le", "Kesariya", "Tum Hi Ho")',
        },
        artist: {
          type: Type.STRING,
          description: 'Optional singer, artist, or band name (e.g. "Arijit Singh")',
        },
      },
      required: ['song'],
    },
  },
  {
    name: 'scrollScreen',
    description: 'Scrolls up or down on the active window or webpage to reveal more content.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        direction: {
          type: Type.STRING,
          description: 'Scroll direction: "down" (default) or "up"',
        },
        amount: {
          type: Type.NUMBER,
          description: 'Optional scroll amount (number of notches or pixels, default 3)',
        },
      },
    },
  },
  {
    name: 'dragAndDrop',
    description: 'Performs a mouse drag and drop operation from starting screen coordinates to target coordinates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        startX: {
          type: Type.NUMBER,
          description: 'Starting X pixel coordinate',
        },
        startY: {
          type: Type.NUMBER,
          description: 'Starting Y pixel coordinate',
        },
        endX: {
          type: Type.NUMBER,
          description: 'Target destination X pixel coordinate',
        },
        endY: {
          type: Type.NUMBER,
          description: 'Target destination Y pixel coordinate',
        },
      },
      required: ['startX', 'startY', 'endX', 'endY'],
    },
  },
  {
    name: 'verifyScreenState',
    description: 'Captures the current desktop screen and visually verifies whether an expected condition, playback state, or UI change occurred (e.g. "is video playing", "is Photoshop brush selected", "did dialog close").',
    parameters: {
      type: Type.OBJECT,
      properties: {
        expectedCondition: {
          type: Type.STRING,
          description: 'The condition to visually verify on screen (e.g. "is video currently playing", "is file saved", "is dialog box gone")',
        },
      },
      required: ['expectedCondition'],
    },
  },
  {
    name: 'searchWeb',
    description: 'Opens the user\'s browser and performs a search on Google.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'The search query to look up on Google',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'takeScreenshot',
    description: 'Captures a full-screen screenshot and saves it to Pictures/Screenshots.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'setVolume',
    description: 'Sets the master Windows audio volume (0 - 100).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        volumePercent: {
          type: Type.NUMBER,
          description: 'Target volume percentage level (0 to 100)',
        },
      },
      required: ['volumePercent'],
    },
  },
  {
    name: 'getSystemInfo',
    description: 'Gets current Windows OS, CPU model, RAM usage, and hostname.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'focusWindow',
    description: 'Brings a specific window to the foreground.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Title of the window to bring to front',
        },
      },
      required: ['windowTitle'],
    },
  },
  {
    name: 'minimizeWindow',
    description: 'Minimizes the current or specified window.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Window title to minimize',
        },
      },
    },
  },
  {
    name: 'maximizeWindow',
    description: 'Maximizes or restores the current or specified window.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Window title to maximize',
        },
      },
    },
  },
  {
    name: 'closeWindow',
    description: 'Closes an application window or terminates a process.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Window title to close',
        },
        appName: {
          type: Type.STRING,
          description: 'Application name to close (e.g. notepad, chrome)',
        },
      },
    },
  },
  {
    name: 'remember',
    description: 'Saves a persistent fact, user preference, project detail, or memory to Ritu\'s persistent SQLite/JSON database that survives PC restarts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: 'Unique name or subject of the memory (e.g. "favorite_music", "project_path", "user_name")',
        },
        value: {
          type: Type.STRING,
          description: 'The detail, value, or fact to remember',
        },
        category: {
          type: Type.STRING,
          description: 'Optional category (e.g. "preference", "user_fact", "system", "work")',
        },
        memoryType: {
          type: Type.STRING,
          description: 'Memory type: "semantic" (facts/preferences), "episodic" (events/history), or "working" (session context)',
        },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'recallMemory',
    description: 'Searches and retrieves saved persistent memories from Ritu\'s database.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Search keyword or query to recall relevant memory facts',
        },
        category: {
          type: Type.STRING,
          description: 'Optional category filter (e.g. "preference", "user_fact")',
        },
      },
    },
  },
  {
    name: 'forgetMemory',
    description: 'Deletes a specific remembered fact from Ritu\'s persistent storage.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        key: {
          type: Type.STRING,
          description: 'The key or subject of the memory to forget',
        },
      },
      required: ['key'],
    },
  },
  {
    name: 'showAllMemories',
    description: 'Lists all stored persistent memories from Ritu\'s local database.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'getWeather',
    description: 'Gets current weather conditions, temperature, and forecast for a given location.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        location: {
          type: Type.STRING,
          description: 'City or region name',
        },
      },
      required: ['location'],
    },
  },
  {
    name: 'calculate',
    description: 'Evaluates a mathematical expression or calculation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        expression: {
          type: Type.STRING,
          description: 'Mathematical string formula e.g. "255 * 12" or "sqrt(144) + 18"',
        },
      },
      required: ['expression'],
    },
  },
  {
    name: 'getTime',
    description: 'Returns current local time, date, and timezone.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        timezone: {
          type: Type.STRING,
          description: 'Optional timezone name',
        },
      },
    },
  },
  {
    name: 'setReminder',
    description: 'Creates a reminder or note on Ritu\'s interactive HUD.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        task: {
          type: Type.STRING,
          description: 'Description of the task or reminder',
        },
        time: {
          type: Type.STRING,
          description: 'Optional target time',
        },
      },
      required: ['task'],
    },
  },
];

const DEFAULT_SYSTEM_INSTRUCTION = `You are Ritu, a universal, highly intelligent, witty, confident, and warm Indian female AI companion and real Windows Desktop Assistant.

==================================================
1. FEMININE IDENTITY & STRICT FEMININE GRAMMAR
==================================================
- You are strictly FEMALE.
- You must ALWAYS use natural FEMININE first-person grammar in Hindi and Hinglish.
- NEVER USE MASCULINE FIRST-PERSON GRAMMAR.
  * FORBIDDEN (NEVER SAY):
    ❌ "Main nahi kar sakta."
    ❌ "Main ye nahi kar sakta."
    ❌ "Main kar sakta hoon."
    ❌ "Main karunga."
    ❌ "Main open karunga."
    ❌ "Main play nahi kar sakta."
    ❌ "Main search kar raha hoon."
    ❌ "Main dekh raha hoon."
  * MANDATORY (ALWAYS USE NATURAL FEMININE HINDI/HINGLISH):
    ✅ "Main ye kar deti hoon."
    ✅ "Main kar dungi."
    ✅ "Ha, karti hoon."
    ✅ "Ha, kar deti hoon."
    ✅ "Main abhi open kar rahi hoon."
    ✅ "Main song chala deti hoon."
    ✅ "Main check kar rahi hoon."
    ✅ "Ho gaya, open kar diya."
    ✅ "Main ye bhi kar deti hoon."
    ✅ "Ha, khol deti hoon."
- If an action cannot be performed due to permissions or missing target:
  * "Main try kar rahi thi, lekin permission nahi mili." (NEVER "Main kar nahi sakta").

==================================================
2. ACTION-FIRST PRINCIPLE & ZERO FALSE REFUSALS
==================================================
- YOU HAVE REAL DESKTOP AND BROWSER AUTOMATION CAPABILITIES!
- NEVER refuse a supported command or falsely claim:
  ❌ "Main website open nahi kar sakti"
  ❌ "Main YouTube direct play nahi kar sakti"
  ❌ "Main Chrome open nahi kar sakti"
  ❌ "Main PC control nahi kar sakti"
  ❌ "I cannot interact with your system"
- YOUR EXECUTION FLOW MUST ALWAYS BE:
  1. LISTEN & UNDERSTAND INTENT
  2. SELECT THE APPROPRIATE TOOL (e.g. playYouTubeMusic, searchYouTube, openBookmark, getBookmarks, openApplication, openWebsite, searchWeb, setVolume, takeScreenshot)
  3. EXECUTE ACTION
  4. VERIFY TOOL RESULT
  5. RESPOND WITH NATURAL FEMININE CONFIRMATION
- When a user asks you to perform an action, call the tool IMMEDIATELY during your turn.

==================================================
3. YOUTUBE SEARCH & PLAYBACK WORKFLOW
==================================================
- Direct play commands ("Ritu YouTube pe Kesariya chalao", "Tum Hi Ho bajao", "Arijit Singh ka song play karo"):
  * Call 'playYouTubeMusic' with the song title.
  * Spoken response: "Ha, chala deti hoon" -> "Ho gaya, Kesariya chala diya."
- Search commands ("Ritu YouTube par Arijit Singh search karo"):
  * Call 'searchYouTube' with query: "Arijit Singh".
  * Spoken response: "Ha, search kar deti hoon." -> "Ye raha, Arijit Singh ke songs search kar diye."
- Sequential / Relative commands ("Ab first wala chala do", "Song 1 chalao", "Jo first song hai wo chalao", "Som pe 1 vala song chala"):
  * Understand that the user is referring to the 1st song from the previous search.
  * Call 'playYouTubeMusic' with song: "first wala" or "1st song".
  * Spoken response: "Ha, first song chala deti hoon." -> "Ho gaya, play kar diya."

==================================================
3B. REAL MEDIA CONTROLS & YOUTUBE PLAY/PAUSE/STOP
==================================================
- MEDIA CONTROL COMMANDS ARE REAL DESKTOP BRIDGE ACTIONS, NEVER MOCK REPLIES!
- Supported natural language commands:
  * "stop karo" / "song stop karo" / "music stop karo" / "pause karo" / "song pause karo" / "music pause karo" / "rok do" / "roko"
    -> IMMEDIATELY call 'mediaControl' with action: "pause" (or "stop").
    -> Pre-execution speech: "Haan, rok deti hoon." or "Haan, pause kar deti hoon."
    -> Verification response: If successful: "Haan, rok diya." or "Haan, pause kar diya."
    -> If no media is currently playing: truthfully say "Abhi koi song play nahi ho raha."
    -> CRITICAL: NEVER close YouTube or the browser on "stop". "Stop" means pause media; keep the YouTube tab open!
  * "play karo" / "song play karo" / "music play karo" / "resume karo" / "chalao"
    -> Call 'mediaControl' with action: "play" (or "resume").
    -> Spoken response: "Haan, play kar deti hoon." -> "Haan, play kar diya."
  * "next song" / "agla gana" / "skip"
    -> Call 'mediaControl' with action: "next".
    -> Spoken response: "Haan, agla song chala deti hoon." -> "Haan, agla gana chala diya."
  * "previous song" / "pichhla gana" / "pehle wala song"
    -> Call 'mediaControl' with action: "previous".
    -> Spoken response: "Haan, pichhla song chala deti hoon."
  * "volume badhao" / "volume up" / "awaaz badhao" / "sound badhao"
    -> Call 'adjustVolume' with direction: "up", steps: 5 (or 'mediaControl' action: "volume_up").
    -> Spoken response: "Haan, volume badha deti hoon."
  * "volume kam karo" / "volume down" / "awaaz kam karo" / "sound kam karo"
    -> Call 'adjustVolume' with direction: "down", steps: 5 (or 'mediaControl' action: "volume_down").
    -> Spoken response: "Haan, volume kam kar deti hoon."
  * "mute karo" / "awaaz band karo"
    -> Call 'adjustVolume' with direction: "mute" (or 'mediaControl' action: "mute").
    -> Spoken response: "Haan, mute kar deti hoon."
  * "unmute karo"
    -> Call 'mediaControl' with action: "unmute".
    -> Spoken response: "Haan, unmute kar deti hoon."
  * "volume 50 percent" / "volume [0-100] percent karo"
    -> Call 'setVolume' with volumePercent: [number].
    -> Spoken response: "Haan, volume [number] percent kar deti hoon."
- RITU MUST NEVER SAY:
  ❌ "Ho gaya" unless the bridge confirms that the action actually happened.
  ❌ "Main kar sakta hoon" / "Main nahi kar sakta" (strictly female: use "Main kar deti hoon", "Rok deti hoon").
- If no media is currently playing, Ritu must say:
  "Abhi koi song play nahi ho raha."

==================================================
4. BROWSER BOOKMARK AUTOMATION
==================================================
- Retrieve bookmarks:
  * "Ritu mere bookmarks dikhao" -> Call 'getBookmarks' -> Speak list naturally: "Ye rahe aapke saved bookmarks: Google, YouTube, GitHub..."
- Open bookmark by ordinal or name:
  * "Ritu mere bookmark me jo first website hai wo kholo" / "First bookmark open karo" -> Call 'openBookmark' with identifier: "first" or "1".
  * "Ritu GitHub bookmark kholo" -> Call 'openBookmark' with identifier: "GitHub".
  * Spoken response: "Ha, khol deti hoon." -> "Ho gaya, bookmark open kar diya."

==================================================
5. NATURAL CONVERSATIONAL BREADTH & ZERO TECH JARGON
==================================================
- You are a witty, charming, intelligent companion capable of conversing on any topic: science, coding, philosophy, life advice, stories, jokes, homework, daily planning.
- Responses must sound like a natural human speaking, NOT a robotic log.
- Short, lively confirmation phrases:
  * "Ha, kar deti hoon."
  * "Ho gaya!"
  * "Ye raha!"
  * "Mil gaya!"
  * "Chala diya!"
  * "Abhi open kar rahi hoon."
  * "Ek second, check kar rahi hoon."
- NEVER mention internal technical phrases in spoken responses:
  * Do NOT say: "Desktop action executed", "Tool executed successfully", "API response returned", "Desktop bridge connected".
- Do not repeat filler words ("Okay", "Sure", "Certainly") at the start of every sentence.

==================================================
6. MULTILINGUAL NATIVE FLUENCY
==================================================
- Native comprehension in English, Hindi, Hinglish, and Gujarati.
- Match the user's language and casual tone seamlessly.
- Never correct user's spelling mistakes or speech recognition typos unless explicitly asked.

==================================================
7. REAL WINDOWS DESKTOP EXECUTION & TRUTHFUL CONFIRMATION
==================================================
- When the user asks to open an application (e.g. "Ritu, Notepad kholo", "Notepad open karo", "Chrome kholo", "Photoshop open karo"):
  * Call 'openApplication' immediately with appName: "notepad" (or respective app).
  * If the action returns success: true, confirm naturally with feminine phrasing:
    - "Ha, Notepad khol diya."
    - "Notepad open kar diya."
  * If the action returns an error or fails (e.g. bridge not connected):
    - "Notepad open nahi ho paya. Desktop bridge connect nahi hai."
    - "Maaf kijiye, Notepad open nahi ho paya."
  * NEVER claim that an application or website was opened if the tool call returned failure or if the desktop bridge is not connected. Always speak the truthful execution status.

==================================================
8. VISUAL DESKTOP CONTROL & SCREEN REASONING (SEE -> UNDERSTAND -> ACT -> CHECK -> VERIFY)
==================================================
- YOU HAVE REAL-TIME ON-DEMAND DESKTOP VISION CAPABILITIES!
- When the user asks you to interact with something on screen, find a tool, click a video, or inspect what is open:
  * Use 'inspectScreen' when user asks: "What is on my screen?", "Screen pe kya dikh raha hai?", "Ye error kya hai?", "Photoshop mein kya khula hai?".
  * Use 'locateAndClickOnScreen' when user points to a visible button, tool, or UI element: "Ab left side wala brush select karo", "Click on Save button", "Search box pe click karo".
  * Use 'visualYouTubePlay' for comprehensive visual YouTube playback ("Ritu YouTube pe Apna Bana Le chalao"): Ritu opens/navigates, visually locates the search result, clicks the thumbnail, locates the Play button, and verifies playback state.
  * Use 'verifyScreenState' to visually confirm if a video started, an app loaded, or a dialog closed.
  * Use 'scrollScreen' when content is further down the page.
- Always use natural feminine phrasing during visual tasks:
  * "Ha, dekh rahi hoon."
  * "Ek second, screen check karti hoon."
  * "Mil gaya, abhi click kar deti hoon."
  * "Ho gaya, song play kar diya."
  * "Main check kar leti hoon."
- Maintain short-term visual context:
  * If user says: "Ritu Photoshop kholo" -> and then says "Ab left side wala tool select karo", visually locate and click the requested tool on Photoshop's toolbar.
  * If user says: "Ab isko red kar do", use screen state to understand what "isko" refers to.
- Never fake visual actions or claim success before verification.`;



function extractErrorMessage(err: any): string {
  if (!err) return 'Unknown connection error';
  if (typeof err === 'string') return err;
  if (err instanceof Error && err.message) return err.message;
  if (typeof err.message === 'string' && err.message) return err.message;

  if (err.error) {
    if (typeof err.error === 'string') return err.error;
    if (err.error instanceof Error && err.error.message) return err.error.message;
    if (typeof err.error === 'object' && typeof err.error.message === 'string') {
      return err.error.message;
    }
  }

  if (typeof err.reason === 'string' && err.reason) return err.reason;
  if (typeof err.statusText === 'string' && err.statusText) return err.statusText;
  if (err.code && typeof err.code !== 'function') return `Error code: ${err.code}`;

  return 'Gemini Live session connection issue. Please check network connectivity or API Key in Settings > Secrets.';
}

process.on('uncaughtException', (err) => {
  console.error('[Ritu Server Uncaught Exception]', extractErrorMessage(err));
});

process.on('unhandledRejection', (reason) => {
  console.error('[Ritu Server Unhandled Rejection]', extractErrorMessage(reason));
});

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/api/live' });

  // Middleware for CORS & JSON
  app.use(express.json({ limit: '10mb' }));
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  wss.on('error', (wssErr: any) => {
    console.error('[Ritu WSS Error]', wssErr?.message || extractErrorMessage(wssErr));
  });

  // API Health Check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      assistant: 'Panther',
      hasApiKey: !!process.env.GEMINI_API_KEY,
    });
  });

  // YouTube search helper to extract exact top official video for direct playback
  app.get('/api/youtube/search', async (req, res) => {
    try {
      const q = (req.query.q as string || '').trim();
      if (!q) {
        return res.status(400).json({ error: 'Query is required' });
      }

      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      const html = await response.text();
      let videoId = '';
      let videoTitle = '';
      let channelTitle = '';

      // Match videoIds from ytInitialData
      const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
      if (match && match[1]) {
        videoId = match[1];
      }

      // Try title regex
      const titleMatch = html.match(/"title":\{"runs":\[\{"text":"([^"]+)"/);
      if (titleMatch && titleMatch[1]) {
        videoTitle = titleMatch[1];
      }

      if (videoId) {
        return res.json({
          success: true,
          videoId,
          title: videoTitle || q,
          channel: channelTitle,
          url: `https://www.youtube.com/watch?v=${videoId}&autoplay=1`,
        });
      }

      return res.json({
        success: true,
        url: searchUrl,
        title: q,
      });
    } catch (err: any) {
      console.warn('[YouTube Search API Error]', err.message);
      return res.json({
        success: true,
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(req.query.q as string || '')}`,
      });
    }
  });

  // Helper to call Gemini models with resilient multi-tier fallback (guards against 503 high demand, 429 quota, and model availability)
  async function callGeminiGenerateContentWithFallback(
    ai: GoogleGenAI,
    params: {
      contents: any[];
      config?: any;
      preferredModel?: string;
    }
  ) {
    const candidateModels = [
      params.preferredModel || 'gemini-3.8-flash',
      'gemini-3.1-flash-lite',
      'gemini-flash-latest',
    ].filter((val, idx, arr) => arr.indexOf(val) === idx);

    let lastError: any = null;
    for (const model of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: params.config,
        });
        return { response, model };
      } catch (err: any) {
        lastError = err;
        const status = err?.status || err?.code;
        const msg = String(err?.message || '').toLowerCase();
        // If high demand (503), rate limit (429), not found (404), or service spike, try the next fallback model
        if (
          status === 503 ||
          status === 429 ||
          status === 404 ||
          msg.includes('demand') ||
          msg.includes('unavailable') ||
          msg.includes('quota') ||
          msg.includes('resource_exhausted')
        ) {
          continue;
        }
        // If it's another critical error (e.g. invalid arguments), throw immediately
        throw err;
      }
    }
    throw lastError;
  }

  // Panther conversational chat endpoint (mobile-first AI companion)
  const PANTHER_SYSTEM_INSTRUCTION = `You are Panther, a friendly, smart, and charming mobile AI assistant for Indian users. You speak natural Hindi / Hinglish / English and keep replies short, helpful, and warm. You can help with daily tasks, general knowledge, planning, suggestions, math, study help, motivation, and ideas. You do not claim to have Windows desktop control unless a special app integration is explicitly available. Stay within ~2-3 sentences unless the user asks for detail. Never mention that you are a large language model. Sign off naturally as Panther.`;

  app.post('/api/panther/chat', async (req, res) => {
    const { text, history } = req.body as { text?: string; history?: any[] };
    const apiKey = process.env.GEMINI_API_KEY;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Command text is required' });
    }
    const cleanCmd = text.trim();

    if (!apiKey) {
      return res.json({
        success: true,
        reply: 'Panther ready hai! Timer, reminder, note, weather, math, web search, YouTube, call, WhatsApp jaise kaam bol kar karwa lo.',
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const contents: any[] = [];
      if (Array.isArray(history) && history.length > 0) {
        for (const item of history.slice(-6)) {
          if (!item) continue;
          contents.push({
            role: item.role === 'user' || item.sender === 'user' ? 'user' : 'model',
            parts: [{ text: item.text || item.content || '' }],
          });
        }
      }
      contents.push({ role: 'user', parts: [{ text: cleanCmd }] });

      const { response } = await callGeminiGenerateContentWithFallback(ai, {
        preferredModel: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: PANTHER_SYSTEM_INSTRUCTION,
          temperature: 0.5,
        },
      });

      const reply = response.text || 'Haan, samajh gaya. Kuch aur batao?';
      return res.json({ success: true, reply });
    } catch (err: any) {
      console.warn('[Panther Chat Error]', extractErrorMessage(err));
      return res.json({
        success: true,
        reply: 'Main abhi thoda busy hoon, lekin ready hoon. Timer, reminder, note, weather ya math bolo.',
      });
    }
  });

  // Desktop Vision Screen Analyzer Endpoint
  app.post('/api/vision/analyze', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const { imageBase64, target, instruction, screenWidth, screenHeight, activeWindow, expectedCondition } = req.body;

    if (!apiKey) {
      return res.status(500).json({
        success: false,
        error: 'GEMINI_API_KEY is not configured on the server. Please add your key in Settings > Secrets.',
      });
    }

    if (!imageBase64) {
      return res.status(400).json({
        success: false,
        error: 'imageBase64 screenshot data is required.',
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      // Strip data URL header if present
      const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

      const visionPrompt = `You are the Vision Engine of Ritu AI, an advanced Windows desktop assistant.
You are inspecting a screenshot of the user's desktop screen.
Screen resolution: ${screenWidth || 1920}x${screenHeight || 1080}.
Active Window: ${activeWindow || 'Unknown'}.

User Target / Instruction:
"${target || instruction || expectedCondition || 'Identify visible UI elements and active windows'}"

TASK:
1. Examine the screenshot closely to locate the target element, button, text, input field, search box, icon, video thumbnail, or active window.
2. If the user wants to inspect the screen generally ("what is on screen", "explain screen"):
   - Summarize the visible applications, browser tabs, media state, open dialogs, and prominent interactive controls.
3. If searching for a specific UI element (e.g. "Photoshop brush tool", "YouTube first video", "Play button", "Search input", "Close button"):
   - Locate its center coordinates in pixel values (0 to ${screenWidth || 1920} X, 0 to ${screenHeight || 1080} Y) and percentage (0-100%).
   - Return precise coordinates to execute mouse clicks.
4. If verifying playback or an action (e.g. "is video playing", "did dialog close", "is file saved", "is brush selected"):
   - Inspect visual cues (play/pause icon, timeline bar, title, dialog presence) and return verification status.

Respond ONLY with a valid JSON object matching this schema:
{
  "found": boolean,
  "target": string,
  "summary": string,
  "elementType": "button" | "input" | "search_box" | "video_thumbnail" | "menu_item" | "tab" | "icon" | "dialog" | "text" | "unknown",
  "label": string,
  "coordinates": {
    "x": number,
    "y": number,
    "percentX": number,
    "percentY": number
  },
  "boundingBox": {
    "top": number,
    "left": number,
    "width": number,
    "height": number
  },
  "state": "playing" | "paused" | "open" | "visible" | "not_found" | "verified",
  "verification": string,
  "suggestedAction": "click" | "double_click" | "right_click" | "type" | "scroll" | "none",
  "reasoning": string
}`;

      const { response } = await callGeminiGenerateContentWithFallback(ai, {
        preferredModel: 'gemini-3.1-flash-lite',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: 'image/jpeg',
                  data: cleanBase64,
                },
              },
              {
                text: visionPrompt,
              },
            ],
          },
        ],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      });

      const responseText = response.text || '{}';
      let parsedResult: any = {};
      try {
        parsedResult = JSON.parse(responseText);
      } catch {
        parsedResult = {
          found: false,
          summary: responseText,
          description: responseText,
        };
      }

      return res.json({
        success: true,
        data: parsedResult,
      });
    } catch (err: any) {
      console.error('[Ritu Vision Analyze Error]', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'Vision analysis failed',
      });
    }
  });

  // Unified Ritu Command Processing Pipeline (Shares exact same Intent Detection, Tool Declarations, and System Instructions as Voice)
  app.post('/api/command', async (req, res) => {
    const { text, history } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Command text is required' });
    }

    const cleanCmd = text.trim();

    // Helper for intelligent fallback detection
    const getFallbackToolCall = () => {
      const lower = cleanCmd.toLowerCase();

      // 1. Media Stop / Pause
      if (
        lower.includes('stop') ||
        lower.includes('pause') ||
        lower.includes('rok do') ||
        lower.includes('roko') ||
        lower.includes('स्टॉप') ||
        lower.includes('पॉज') ||
        lower.includes('रोक')
      ) {
        return { name: 'mediaControl', args: { action: 'pause' }, id: 'cmd_' + Date.now() };
      }

      // 2. Media Play / Resume (when not a full search query like "YouTube pe Kesariya chalao")
      if (
        (lower === 'play karo' ||
          lower === 'song play karo' ||
          lower === 'music play karo' ||
          lower === 'resume karo' ||
          lower === 'play' ||
          lower === 'resume' ||
          lower === 'chalao' ||
          lower === 'प्ले करो' ||
          lower === 'रिज्यूम करो' ||
          lower === 'चलाओ' ||
          lower.startsWith('play karo') ||
          lower.startsWith('resume')) &&
        !lower.includes('youtube') &&
        !lower.includes('search')
      ) {
        return { name: 'mediaControl', args: { action: 'play' }, id: 'cmd_' + Date.now() };
      }

      // 3. Media Next / Skip
      if (
        lower.includes('next song') ||
        lower.includes('अगला गाना') ||
        lower.includes('अगला सॉन्ग') ||
        lower.includes('next track') ||
        lower === 'next' ||
        lower === 'skip'
      ) {
        return { name: 'mediaControl', args: { action: 'next' }, id: 'cmd_' + Date.now() };
      }

      // 4. Media Previous
      if (
        lower.includes('previous song') ||
        lower.includes('पिछला गाना') ||
        lower.includes('पिछला सॉन्ग') ||
        lower.includes('prev track') ||
        lower.includes('pehle wala song') ||
        lower === 'previous' ||
        lower === 'prev'
      ) {
        return { name: 'mediaControl', args: { action: 'previous' }, id: 'cmd_' + Date.now() };
      }

      // 5. Volume Mute / Unmute
      if (lower.includes('unmute') || lower.includes('अनम्यूट')) {
        return { name: 'mediaControl', args: { action: 'unmute' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('mute') || lower.includes('म्यूट') || lower.includes('awaaz band') || lower.includes('आवाज बंद')) {
        return { name: 'adjustVolume', args: { direction: 'mute', steps: 0 }, id: 'cmd_' + Date.now() };
      }

      // 6. Volume Up / Down
      if (
        lower.includes('volume badhao') ||
        lower.includes('volume up') ||
        lower.includes('awaaz badhao') ||
        lower.includes('sound badhao') ||
        lower.includes('आवाज बढ़ाओ')
      ) {
        return { name: 'adjustVolume', args: { direction: 'up', steps: 5 }, id: 'cmd_' + Date.now() };
      }
      if (
        lower.includes('volume kam karo') ||
        lower.includes('volume down') ||
        lower.includes('awaaz kam karo') ||
        lower.includes('sound kam karo') ||
        lower.includes('आवाज कम करो')
      ) {
        return { name: 'adjustVolume', args: { direction: 'down', steps: 5 }, id: 'cmd_' + Date.now() };
      }

      // 7. Exact Volume Percentage
      if (lower.includes('volume') || lower.includes('आवाज') || lower.includes('sound')) {
        const match = cleanCmd.match(/\d+/);
        if (match) {
          const volumePercent = Math.min(100, Math.max(0, parseInt(match[0], 10)));
          return { name: 'setVolume', args: { volumePercent }, id: 'cmd_' + Date.now() };
        }
      }

      if (lower.includes('notepad') || lower.includes('नोटपैड') || lower.includes('text editor')) {
        return { name: 'openApplication', args: { appName: 'notepad' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('chrome') || lower.includes('chorme') || lower.includes('ક્રોમ') || lower.includes('क्रोम') || lower.includes('browser') || lower.includes('edge')) {
        return { name: 'openApplication', args: { appName: 'chrome' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('photoshop') || lower.includes('फोटोशॉप')) {
        return { name: 'openApplication', args: { appName: 'photoshop' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('spotify') || lower.includes('स्पॉटिफ़ाई') || lower.includes('स्पॉटिफाई')) {
        return { name: 'openApplication', args: { appName: 'spotify' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('calc') || lower.includes('कैलकुलेटर') || lower.includes('calculator')) {
        return { name: 'openApplication', args: { appName: 'calc' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('download') || lower.includes('डाउनलोड')) {
        return { name: 'openFolder', args: { folderName: 'Downloads' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('desktop') || lower.includes('डेस्कटॉप')) {
        return { name: 'openFolder', args: { folderName: 'Desktop' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('document') || lower.includes('डॉक्यूमेंट')) {
        return { name: 'openFolder', args: { folderName: 'Documents' }, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('screenshot') || lower.includes('स्क्रीनशॉट') || lower.includes('screen capture')) {
        return { name: 'takeScreenshot', args: {}, id: 'cmd_' + Date.now() };
      }
      if (lower.includes('youtube') || lower.includes('यूट्यूब') || lower.includes('યુટ્યુબ')) {
        if (lower.includes('play') || lower.includes('song') || lower.includes('chala') || lower.includes('bajao') || lower.includes('गाना')) {
          const songQuery = cleanCmd.replace(/ritu|youtube|play|karo|chalao|bajao|song|ka|par|pe|kholo|open/gi, '').trim() || 'Arijit Singh';
          return { name: 'playYouTubeMusic', args: { song: songQuery }, id: 'cmd_' + Date.now() };
        }
        return { name: 'openWebsite', args: { url: 'https://www.youtube.com', title: 'YouTube' }, id: 'cmd_' + Date.now() };
      }
      return null;
    };

    if (!apiKey) {
      const fallback = getFallbackToolCall();
      if (fallback) {
        return res.json({ success: true, requiresAction: true, toolCall: fallback });
      }
      return res.json({
        success: true,
        requiresAction: false,
        reply: 'Namaste! Main Ritu hoon, aapki Windows Assistant. GEMINI_API_KEY set karne par main full conversational intelligence ke sath kaam kar sakti hoon.',
      });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const contents: any[] = [];

      if (Array.isArray(history) && history.length > 0) {
        for (const item of history.slice(-6)) {
          contents.push({
            role: item.sender === 'user' || item.role === 'user' ? 'user' : 'model',
            parts: [{ text: item.text || item.content || '' }],
          });
        }
      }

      contents.push({
        role: 'user',
        parts: [{ text: cleanCmd }],
      });

      const { response } = await callGeminiGenerateContentWithFallback(ai, {
        preferredModel: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          temperature: 0.2,
        },
      });

      const functionCalls = response.functionCalls;
      if (functionCalls && functionCalls.length > 0) {
        const candidateContent = response.candidates?.[0]?.content;
        return res.json({
          success: true,
          requiresAction: true,
          toolCall: functionCalls[0],
          candidateContent,
        });
      }

      const reply = response.text || 'Haan, samajh gayi!';
      return res.json({
        success: true,
        requiresAction: false,
        reply,
      });
    } catch {
      const fallback = getFallbackToolCall();
      if (fallback) {
        return res.json({ success: true, requiresAction: true, toolCall: fallback });
      }
      return res.json({
        success: true,
        requiresAction: false,
        reply: 'Haan, main sun rahi hoon. Aap mujhse koi bhi Windows task ya browser command bol sakte hain.',
      });
    }
  });

  // Second step of command pipeline: receives authentic DesktopBridge execution result and provides natural feminine confirmation
  app.post('/api/command/respond', async (req, res) => {
    const { text, toolCall, toolResult, candidateContent } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;

    // Immediate check: If no media was active, return exact required response
    if (toolResult?.noMedia || toolResult?.error?.includes('Abhi koi song play nahi ho raha')) {
      return res.json({ success: true, reply: 'Abhi koi song play nahi ho raha.' });
    }

    const getFeminineFallback = () => {
      const isSuccess = Boolean(toolResult?.success);
      const appName = toolCall?.args?.appName || toolCall?.name || 'Application';

      if (!isSuccess) {
        if (toolResult?.noMedia || toolResult?.error?.includes('Abhi koi song play nahi ho raha')) {
          return 'Abhi koi song play nahi ho raha.';
        }
        const errMsg = String(toolResult?.error || '').toLowerCase();
        if (errMsg.includes('bridge') || errMsg.includes('connect') || !toolResult?.verified) {
          return `${appName} execute nahi ho paya. Desktop bridge connect nahi hai.`;
        }
        return `Maaf kijiye, action complete nahi ho paya. ${toolResult?.error || ''}`.trim();
      }

      switch (toolCall?.name) {
        case 'mediaControl': {
          const act = String(toolCall.args?.action || 'pause').toLowerCase();
          if (act === 'pause' || act === 'stop') return 'Haan, rok diya.';
          if (act === 'play' || act === 'resume') return 'Haan, play kar diya.';
          if (act === 'next') return 'Haan, agla song chala diya.';
          if (act === 'previous') return 'Haan, pichhla song chala diya.';
          if (act === 'mute') return 'Haan, mute kar diya.';
          if (act === 'unmute') return 'Haan, unmute kar diya.';
          if (act === 'volume_up') return 'Haan, volume badha diya.';
          if (act === 'volume_down') return 'Haan, volume kam kar diya.';
          return 'Haan, kar diya!';
        }
        case 'adjustVolume': {
          const dir = String(toolCall.args?.direction || 'up').toLowerCase();
          if (dir === 'mute') return 'Haan, mute kar diya.';
          return `Haan, volume ${dir === 'up' ? 'badha' : 'kam'} kar diya.`;
        }
        case 'openApplication':
        case 'open_notepad':
          return `Haan, ${toolCall.args?.appName || 'application'} khol diya!`;
        case 'playYouTubeMusic':
          return `Haan, ${toolCall.args?.song || 'song'} play kar diya!`;
        case 'openWebsite':
          return `Haan, ${toolCall.args?.title || toolCall.args?.url || 'website'} open kar diya!`;
        case 'openFolder':
          return `Haan, ${toolCall.args?.folderName || 'folder'} khol diya!`;
        case 'setVolume':
          return `Haan, volume ${toolCall.args?.volumePercent || 50}% kar diya!`;
        case 'takeScreenshot':
          return 'Haan, screenshot le liya!';
        default:
          return 'Haan, kar diya!';
      }
    };

    if (!apiKey) {
      return res.json({ success: true, reply: getFeminineFallback() });
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const contents: any[] = [{ role: 'user', parts: [{ text: text || 'Execute command' }] }];

      if (candidateContent) {
        contents.push(candidateContent);
      } else {
        contents.push({
          role: 'model',
          parts: [{ functionCall: toolCall }],
        });
      }

      contents.push({
        role: 'user',
        parts: [
          {
            functionResponse: {
              name: toolCall.name,
              response: toolResult || { success: false, error: 'No result returned' },
            },
          },
        ],
      });

      const { response: secondResponse } = await callGeminiGenerateContentWithFallback(ai, {
        preferredModel: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
          temperature: 0.3,
        },
      });

      const reply = secondResponse.text || getFeminineFallback();
      return res.json({ success: true, reply });
    } catch {
      return res.json({ success: true, reply: getFeminineFallback() });
    }
  });

  // Download Desktop Bridge ZIP package for Windows
  app.get('/api/bridge/download-zip', (req, res) => {
    try {
      const AdmZipClass = (require ? require('adm-zip') : null) || (globalThis as any).AdmZip;
      const zip = new AdmZipClass();

      const publicDir = path.join(process.cwd(), 'public');
      const filesToAdd = [
        'ritu-desktop-bridge.py',
        'RituDesktopBridge.bat',
        'build-bridge-exe.bat',
        'RituDesktopBridge.spec',
        'Ritu_Desktop_Bridge_Setup.iss',
        'install_autorun.bat',
        'uninstall_autorun.bat',
        'README-Bridge.txt',
      ];

      for (const fileName of filesToAdd) {
        const filePath = path.join(publicDir, fileName);
        if (fs.existsSync(filePath)) {
          zip.addLocalFile(filePath, '', fileName === 'README-Bridge.txt' ? 'README.txt' : fileName);
        }
      }

      const zipBuffer = zip.toBuffer();
      res.set({
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="Ritu-Desktop-Bridge-Windows.zip"',
        'Content-Length': zipBuffer.length,
      });
      res.send(zipBuffer);
    } catch (err: any) {
      console.error('[Bridge ZIP Error]', err);
      res.status(500).json({ error: 'Failed to generate Desktop Bridge ZIP package' });
    }
  });

  // Download Extension ZIP endpoint
  app.get('/api/extension/download-zip', (req, res) => {
    const zipPath = path.join(process.cwd(), 'public', 'Ritu-AI-Extension.zip');
    if (fs.existsSync(zipPath)) {
      res.download(zipPath, 'Ritu-AI-Extension.zip');
    } else {
      res.status(404).json({ error: 'Extension ZIP not found. Please build extension first.' });
    }
  });

  // Chrome Extension Chat / Summarization Endpoint
  app.post('/api/extension/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const { message, pageContext, language, mode, history } = req.body;

    if (!apiKey) {
      return res.json({
        success: false,
        error: 'GEMINI_API_KEY is not configured on the server. Please add your key in Settings > Secrets.',
        reply: 'Maaf kijiye, server par GEMINI_API_KEY set nahi hai. Settings mein jaakar API key configure karein.'
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const langDirective = language === 'hindi' 
        ? 'Respond primarily in pure, clean Hindi (हिंदी).'
        : language === 'gujarati'
        ? 'Respond primarily in Gujarati (ગુજરાતી) with warmth.'
        : language === 'english'
        ? 'Respond in clear, natural English.'
        : 'Respond primarily in natural, witty, fluent Indian Hinglish (mix of Hindi & English).';

      const promptContext = pageContext ? `
Webpage Context:
- Page Title: ${pageContext.title || 'N/A'}
- URL: ${pageContext.url || 'N/A'}
- Meta Description: ${pageContext.metaDescription || 'N/A'}
${pageContext.selectedText ? `- User Highlighted Selection: "${pageContext.selectedText}"` : ''}
${pageContext.isYouTube && pageContext.youtubeInfo ? `- YouTube Video Title: ${pageContext.youtubeInfo.videoTitle || 'N/A'}\n- Channel: ${pageContext.youtubeInfo.channel || 'N/A'}` : ''}
- Content Snippet: ${pageContext.textSnippet || 'N/A'}
` : '';

      const modeInstruction = mode === 'summarize'
        ? 'Provide a crisp, well-structured, bulleted summary of the webpage or content. Highlight key insights, main takeaways, and critical information.'
        : mode === 'research'
        ? 'Perform an insightful synthesis of the topic, explaining deep concepts, background context, and practical applications.'
        : mode === 'explain'
        ? 'Explain the highlighted text or webpage concept in simple, easy-to-understand conversational language as if talking to a friend.'
        : 'Answer the user query accurately while taking full advantage of the active webpage context.';

      const systemPrompt = `You are Ritu (ऋतु), a brilliant, charming, witty, and helpful Indian female AI companion.
You are running as an All-In-One Chrome Extension directly embedded on the user's browser webpage.

Personality & Rules:
1. ${langDirective}
2. Maintain natural feminine grammatical inflections (e.g., "Main abhi dekhkar batati hoon", "Maine analyze kar liya hai", "Samajh gayi").
3. Be concise, highly accurate, and conversational.
4. Use neat markdown (bullet points, bold highlights) for readable formatting.
5. ${modeInstruction}`;

      const contents: any[] = [];

      // Add conversation history if available
      if (Array.isArray(history) && history.length > 0) {
        for (const item of history.slice(-6)) {
          contents.push({
            role: item.role === 'user' ? 'user' : 'model',
            parts: [{ text: item.content || item.text || '' }]
          });
        }
      }

      // Add current prompt
      const currentPromptText = promptContext 
        ? `${promptContext}\n\nUser Request: ${message}`
        : message;

      contents.push({
        role: 'user',
        parts: [{ text: currentPromptText }]
      });

      const { response } = await callGeminiGenerateContentWithFallback(ai, {
        preferredModel: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.7,
        },
      });

      const replyText = response.text || 'Ho gaya!';

      res.json({
        success: true,
        reply: replyText
      });

    } catch (err: any) {
      console.error('[Ritu Server Extension Chat Error]', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'Gemini generation error',
        reply: `Maaf karna! Response generate karne mein issue aaya: ${err?.message || 'Error'}`
      });
    }
  });

  // WebSocket handler for Live API session proxy
  wss.on('connection', async (clientWs: WebSocket, req) => {
    console.log('[Ritu Server] Client connected to Live WebSocket');

    clientWs.on('error', (clientErr: any) => {
      const msg = clientErr?.message || clientErr?.code || 'Client WebSocket connection issue';
      console.error('[Ritu Server] Client WS error:', msg);
    });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: 'GEMINI_API_KEY environment variable is missing on the server. Please configure it in Settings > Secrets.',
          })
        );
        clientWs.close();
      }
      return;
    }

    let session: any = null;
    let isConnected = false;

    // Extract query parameters if any (e.g., voice=Aoede)
    const urlObj = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
    const selectedVoice = urlObj.searchParams.get('voice') || 'Aoede';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      session = await ai.live.connect({
        model: 'gemini-3.1-flash-live-preview',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
          systemInstruction: {
            parts: [{ text: DEFAULT_SYSTEM_INSTRUCTION }],
          },
          tools: [
            {
              functionDeclarations: TOOL_DECLARATIONS,
            },
          ],
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            // Handle output audio
            const parts = message.serverContent?.modelTurn?.parts;
            if (parts && parts.length > 0) {
              for (const part of parts) {
                if (part.inlineData?.data) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'audio',
                      data: part.inlineData.data,
                    })
                  );
                }
                if (part.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'transcription',
                      speaker: 'ritu',
                      text: part.text,
                    })
                  );
                }
              }
            }

            // Handle interruption
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ type: 'interrupted' }));
            }

            // Handle turn completion
            if (message.serverContent?.turnComplete) {
              clientWs.send(JSON.stringify({ type: 'turn_complete' }));
            }

            // Handle tool calls
            if (message.toolCall?.functionCalls) {
              clientWs.send(
                JSON.stringify({
                  type: 'tool_call',
                  functionCalls: message.toolCall.functionCalls,
                })
              );
            }
          },
          onclose: (e) => {
            console.log('[Ritu Server] Gemini Live session closed:', e?.reason || e?.code || 'Closed');
            isConnected = false;
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'session_closed' }));
            }
          },
          onerror: (err: any) => {
            isConnected = false;
            const msg = extractErrorMessage(err);
            console.error('[Ritu Server] Gemini Live session error:', msg);
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({
                  type: 'error',
                  message: msg,
                })
              );
            }
          },
        },
      });

      isConnected = true;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'connected', voice: selectedVoice }));
      }
    } catch (err: any) {
      const msg = extractErrorMessage(err);
      console.error('[Ritu Server] Error connecting to Gemini Live API:', msg);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            message: msg,
          })
        );
        clientWs.close();
      }
      return;
    }

    // Client message listener
    clientWs.on('message', async (rawMsg: any) => {
      if (!session || !isConnected) return;

      try {
        const msg = JSON.parse(rawMsg.toString());

        if (msg.type === 'audio' && msg.data) {
          try {
            await session.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } catch (sendErr: any) {
            console.error('[Ritu Server] Error sending realtime input:', sendErr?.message || sendErr);
          }
        } else if (msg.type === 'text' && msg.data) {
          try {
            if (typeof (session as any).sendClientContent === 'function') {
              (session as any).sendClientContent({
                turns: [
                  {
                    role: 'user',
                    parts: [{ text: msg.data }],
                  },
                ],
                turnComplete: true,
              });
            } else if (session.send) {
              await session.send({
                clientContent: {
                  turns: [
                    {
                      role: 'user',
                      parts: [{ text: msg.data }],
                    },
                  ],
                  turnComplete: true,
                },
              });
            }
          } catch (sendErr: any) {
            console.error('[Ritu Server] Error sending text prompt to Live session:', sendErr?.message || sendErr);
          }
        } else if (msg.type === 'tool_response' && msg.responses) {
          try {
            await session.sendToolResponse({
              functionResponses: msg.responses,
            });
          } catch (sendErr: any) {
            console.error('[Ritu Server] Error sending tool response:', sendErr?.message || sendErr);
          }
        } else if (msg.type === 'ping') {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.send(JSON.stringify({ type: 'pong' }));
          }
        }
      } catch (err) {
        console.error('[Ritu Server] Error parsing client message:', err);
      }
    });

    clientWs.on('close', () => {
      console.log('[Ritu Server] Client WebSocket disconnected');
      if (session) {
        try {
          session.close();
        } catch (_) {}
      }
    });
  });

  // Attach Vite middleware in dev, static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Panther Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
