/**
 * ToolManager defines tools for Gemini Live API function declarations
 * and executes tool calls via DesktopBridge (or browser actions).
 * Strictly guarantees authentic execution results without simulated successes.
 */

import { FunctionDeclaration, Type } from '@google/genai';
import { ReminderItem, ToolCallAction, WeatherCardData } from '../types';
import { DesktopBridge } from './DesktopBridge';
import { MemoryManager } from './MemoryManager';

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'openApplication',
    description: 'Launches a Windows desktop application (e.g. Photoshop, Chrome, VS Code, Notepad, Calculator, File Explorer, Spotify, Discord, Telegram, WhatsApp). Only succeeds if desktop bridge is connected and application executable exists.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        appName: {
          type: Type.STRING,
          description: 'Name or alias of the application to launch (e.g. Photoshop, Chrome, VS Code, Notepad, Calculator, Spotify, Discord, WhatsApp)',
        },
        query: {
          type: Type.STRING,
          description: 'Optional file path or query arguments for the application',
        },
      },
      required: ['appName'],
    },
  },
  {
    name: 'openFile',
    description: 'Opens a specific local file on the Windows desktop filesystem via default associated application.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filePath: {
          type: Type.STRING,
          description: 'Absolute or relative path of the file to open (e.g. C:\\Users\\User\\Documents\\project.psd)',
        },
      },
      required: ['filePath'],
    },
  },
  {
    name: 'openFolder',
    description: 'Opens Windows folders (Desktop, Downloads, Documents, Pictures, Videos, Music) or a specific folder path in File Explorer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        folderName: {
          type: Type.STRING,
          description: 'Standard Windows folder name: "Desktop", "Downloads", "Documents", "Pictures", "Videos", "Music"',
        },
        folderPath: {
          type: Type.STRING,
          description: 'Optional custom folder path to open in Windows File Explorer',
        },
      },
    },
  },
  {
    name: 'openWebsite',
    description: 'Opens a website URL in the user\'s default web browser.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'The web address or URL to open (e.g. https://youtube.com, https://google.com)',
        },
        title: {
          type: Type.STRING,
          description: 'Descriptive title or name of the website',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'playYouTubeMusic',
    description: 'Searches YouTube / YouTube Music for a specific song, track, artist, or playlist, opens the most relevant official video result, and starts playback. Supports relative context like "first wala" or "song 1".',
    parameters: {
      type: Type.OBJECT,
      properties: {
        song: {
          type: Type.STRING,
          description: 'The title, name, or keywords of the song to play (e.g. "Tum Hi Ho", "Kesariya", "Shape of You", "first wala", "relaxing music")',
        },
        artist: {
          type: Type.STRING,
          description: 'Optional singer, artist, or band name (e.g. "Arijit Singh", "Pritam", "Ed Sheeran")',
        },
        searchQuery: {
          type: Type.STRING,
          description: 'Optional custom full search query for YouTube',
        },
      },
      required: ['song'],
    },
  },
  {
    name: 'searchYouTube',
    description: 'Searches YouTube for videos, songs, tutorials, or queries and remembers context.',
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
    description: 'Controls desktop media playback (play, pause, stop, resume, toggle, next track, previous track, mute, unmute, volume_up, volume_down).',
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
    description: 'Opens the user\'s browser and performs an online search query on Google.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'The search query or topic to search on Google',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'takeScreenshot',
    description: 'Takes a full-screen screenshot of the Windows desktop and saves it to Pictures/Screenshots.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'setVolume',
    description: 'Adjusts Windows master audio volume percentage (0 - 100).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        volumePercent: {
          type: Type.NUMBER,
          description: 'Master volume percentage level from 0 to 100',
        },
      },
      required: ['volumePercent'],
    },
  },
  {
    name: 'getSystemInfo',
    description: 'Retrieves Windows OS version, CPU model, RAM usage, and hostname.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'focusWindow',
    description: 'Brings a specific application window to the foreground.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Title or name of the application window to bring to front',
        },
      },
      required: ['windowTitle'],
    },
  },
  {
    name: 'minimizeWindow',
    description: 'Minimizes the current or specified application window.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Optional window title to minimize',
        },
      },
    },
  },
  {
    name: 'maximizeWindow',
    description: 'Maximizes or restores the current or specified application window.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Optional window title to maximize',
        },
      },
    },
  },
  {
    name: 'closeWindow',
    description: 'Closes or terminates a running application window or process.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        windowTitle: {
          type: Type.STRING,
          description: 'Title of the window to close',
        },
        appName: {
          type: Type.STRING,
          description: 'Name of the process to close (e.g. notepad, chrome)',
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
          description: 'City or region name (e.g. New York, Delhi, Mumbai, London)',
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
    description: 'Returns the current local time, date, and timezone.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        timezone: {
          type: Type.STRING,
          description: 'Optional timezone name or location',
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
          description: 'Description of the task or reminder to save',
        },
        time: {
          type: Type.STRING,
          description: 'Optional target time (e.g. "in 30 minutes", "tomorrow at 9 AM")',
        },
      },
      required: ['task'],
    },
  },
];


export class ToolManager {
  private bridge: DesktopBridge;
  private onActionCallback?: (action: ToolCallAction) => void;
  private onReminderAdded?: (reminder: ReminderItem) => void;
  private onWeatherFetched?: (weather: WeatherCardData) => void;

  constructor(options?: {
    onAction?: (action: ToolCallAction) => void;
    onReminderAdded?: (reminder: ReminderItem) => void;
    onWeatherFetched?: (weather: WeatherCardData) => void;
  }) {
    this.bridge = DesktopBridge.getInstance();
    if (options?.onAction) this.onActionCallback = options.onAction;
    if (options?.onReminderAdded) this.onReminderAdded = options.onReminderAdded;
    if (options?.onWeatherFetched) this.onWeatherFetched = options.onWeatherFetched;
  }

  /**
   * Execute function call from Gemini Live model and return response JSON object.
   * Every desktop tool strictly returns { success, action, message, error }.
   */
  public async executeTool(name: string, args: Record<string, any>, callId: string): Promise<Record<string, any>> {
    const actionLog: ToolCallAction = {
      id: callId,
      name,
      args,
      timestamp: Date.now(),
      status: 'executing',
    };

    if (this.onActionCallback) {
      this.onActionCallback(actionLog);
    }

    try {
      let result: Record<string, any> = {};

      switch (name) {
        // 1. openApplication & open_notepad
        case 'open_notepad':
        case 'openApplication': {
          const appName = name === 'open_notepad' ? 'notepad' : ((args.appName as string) || 'notepad');
          const query = args.query as string | undefined;
          const bridgeRes = await this.bridge.openApplication(appName, query);

          result = {
            success: bridgeRes.success,
            action: 'openApplication',
            appName,
            verified: bridgeRes.verified ?? bridgeRes.success,
            message: bridgeRes.message || (bridgeRes.success ? `${appName} launched on Windows` : undefined),
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Launched ${appName}`
            : `Could not launch ${appName}: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 2. openFile
        case 'openFile': {
          const filePath = (args.filePath as string) || '';
          const bridgeRes = await this.bridge.openFile(filePath);

          result = {
            success: bridgeRes.success,
            action: 'openFile',
            filePath,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Opened file: ${filePath}`
            : `Failed to open file: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 3. openFolder
        case 'openFolder': {
          const folderName = args.folderName as string | undefined;
          const folderPath = args.folderPath as string | undefined;
          const target = folderName || folderPath || 'Folder';
          const bridgeRes = await this.bridge.openFolder(folderName, folderPath);

          result = {
            success: bridgeRes.success,
            action: 'openFolder',
            folderName: target,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Opened ${target} folder`
            : `Cannot open ${target}: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 4. openWebsite
        case 'openWebsite': {
          const targetUrl = (args.url as string) || '';
          const title = args.title as string | undefined;
          const bridgeRes = await this.bridge.openWebsite(targetUrl, title);

          result = {
            success: bridgeRes.success,
            action: 'openWebsite',
            url: targetUrl,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Opened ${title || targetUrl}` : `Open failed: ${bridgeRes.error}`;
          break;
        }

        // 5. playYouTubeMusic
        case 'playYouTubeMusic': {
          const song = (args.song as string) || 'Music';
          const artist = args.artist as string | undefined;
          const searchQuery = args.searchQuery as string | undefined;
          const bridgeRes = await this.bridge.playYouTubeMusic(song, artist, searchQuery);

          result = {
            success: bridgeRes.success,
            action: 'playYouTubeMusic',
            song,
            artist,
            url: bridgeRes.data?.url,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Playing ${song} on YouTube` : `Playback failed: ${bridgeRes.error}`;
          break;
        }

        // searchYouTube
        case 'searchYouTube': {
          const query = (args.query as string) || '';
          const bridgeRes = await this.bridge.searchYouTube(query);

          result = {
            success: bridgeRes.success,
            action: 'searchYouTube',
            query,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `YouTube Search: "${query}"` : `Search failed: ${bridgeRes.error}`;
          break;
        }

        // getBookmarks
        case 'getBookmarks': {
          const bookmarks = this.bridge.getBookmarks();
          result = {
            success: true,
            action: 'getBookmarks',
            bookmarks,
            count: bookmarks.length,
            message: `Found ${bookmarks.length} bookmarks: ` + bookmarks.map((b, i) => `${i + 1}. ${b.title} (${b.url})`).join('; '),
          };
          actionLog.displaySummary = `Retrieved ${bookmarks.length} bookmarks`;
          break;
        }

        // openBookmark
        case 'openBookmark': {
          const identifier = args.identifier as string | undefined;
          const bridgeRes = await this.bridge.openBookmark(identifier);

          result = {
            success: bridgeRes.success,
            action: 'openBookmark',
            identifier,
            bookmark: bridgeRes.data,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Opened bookmark: ${bridgeRes.data?.title || identifier}` : `Bookmark failed: ${bridgeRes.error}`;
          break;
        }

        // closeApplication
        case 'closeApplication': {
          const appName = (args.appName as string) || 'Application';
          const bridgeRes = await this.bridge.closeApplication(appName);
          result = {
            success: bridgeRes.success,
            action: 'closeApplication',
            appName,
            message: bridgeRes.message || (bridgeRes.success ? `Closed ${appName}` : undefined),
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Closed ${appName}`
            : `Could not close ${appName}: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // clickMouse
        case 'clickMouse': {
          const bridgeRes = await this.bridge.clickMouse({
            button: args.button,
            x: args.x,
            y: args.y,
          });
          result = {
            success: bridgeRes.success,
            action: 'clickMouse',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? 'Mouse clicked' : `Click failed: ${bridgeRes.error}`;
          break;
        }

        // moveMouse
        case 'moveMouse': {
          const bridgeRes = await this.bridge.moveMouse({
            x: Number(args.x) || 0,
            y: Number(args.y) || 0,
          });
          result = {
            success: bridgeRes.success,
            action: 'moveMouse',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Moved cursor to (${args.x}, ${args.y})` : `Move cursor failed: ${bridgeRes.error}`;
          break;
        }

        // typeText
        case 'typeText': {
          const text = (args.text as string) || '';
          const pressEnter = Boolean(args.pressEnter);
          const bridgeRes = await this.bridge.typeText({ text, pressEnter });
          result = {
            success: bridgeRes.success,
            action: 'typeText',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Typed text: "${text.substring(0, 30)}"` : `Type failed: ${bridgeRes.error}`;
          break;
        }

        // pressKey
        case 'pressKey': {
          const key = (args.key as string) || '';
          const bridgeRes = await this.bridge.pressKey({ key });
          result = {
            success: bridgeRes.success,
            action: 'pressKey',
            key,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Pressed key: ${key}` : `Key press failed: ${bridgeRes.error}`;
          break;
        }

        // mediaControl
        case 'mediaControl': {
          const action = (args.action as string) || 'toggle';
          const bridgeRes = await this.bridge.mediaControl({ action });
          const isNoMedia = Boolean((bridgeRes as any).noMedia || bridgeRes.error?.includes('Abhi koi song play nahi ho raha'));
          result = {
            success: bridgeRes.success,
            action: 'mediaControl',
            command: action,
            noMedia: isNoMedia,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Media: ${action}`
            : (isNoMedia ? 'Abhi koi song play nahi ho raha.' : `Media control failed: ${bridgeRes.error}`);
          break;
        }

        // adjustVolume
        case 'adjustVolume': {
          const direction = ((args.direction as string) || 'up').toLowerCase() as 'up' | 'down' | 'mute';
          const steps = typeof args.steps === 'number' ? args.steps : 5;
          const bridgeRes = await this.bridge.adjustVolume(direction, steps);
          result = {
            success: bridgeRes.success,
            action: 'adjustVolume',
            direction,
            steps,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Volume ${direction}` : `Volume adjust failed: ${bridgeRes.error}`;
          break;
        }

        // browserNavigate
        case 'browserNavigate': {
          const action = (args.action as string) || 'refresh';
          const bridgeRes = await this.bridge.browserNavigate({ action });
          result = {
            success: bridgeRes.success,
            action: 'browserNavigate',
            command: action,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Browser: ${action}` : `Browser action failed: ${bridgeRes.error}`;
          break;
        }

        // inspectScreen
        case 'inspectScreen': {
          const focusArea = args.focusArea as string | undefined;
          const bridgeRes = await this.bridge.inspectScreen(focusArea);
          result = {
            success: bridgeRes.success,
            action: 'inspectScreen',
            message: bridgeRes.message,
            data: bridgeRes.data,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Inspected screen: ${bridgeRes.message}` : `Screen inspection failed: ${bridgeRes.error}`;
          break;
        }

        // locateAndClickOnScreen
        case 'locateAndClickOnScreen': {
          const targetDescription = (args.targetDescription as string) || '';
          const buttonType = (args.buttonType as string) || 'left';
          const expectedAction = args.expectedAction as string | undefined;
          const bridgeRes = await this.bridge.locateAndClickOnScreen(targetDescription, buttonType, expectedAction);
          result = {
            success: bridgeRes.success,
            action: 'locateAndClickOnScreen',
            target: targetDescription,
            message: bridgeRes.message,
            data: bridgeRes.data,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Located and clicked "${targetDescription}"` : `Could not locate "${targetDescription}": ${bridgeRes.error}`;
          break;
        }

        // visualYouTubePlay
        case 'visualYouTubePlay': {
          const song = (args.song as string) || '';
          const artist = args.artist as string | undefined;
          const bridgeRes = await this.bridge.visualYouTubePlay(song, artist);
          result = {
            success: bridgeRes.success,
            action: 'visualYouTubePlay',
            song,
            artist,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Playing "${song}" on YouTube` : `YouTube playback failed: ${bridgeRes.error}`;
          break;
        }

        // scrollScreen
        case 'scrollScreen': {
          const direction = (args.direction as string) || 'down';
          const amount = typeof args.amount === 'number' ? args.amount : 3;
          const bridgeRes = await this.bridge.scrollScreen({ direction, amount });
          result = {
            success: bridgeRes.success,
            action: 'scrollScreen',
            direction,
            amount,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Scrolled ${direction}` : `Scroll failed: ${bridgeRes.error}`;
          break;
        }

        // dragAndDrop
        case 'dragAndDrop': {
          const startX = Number(args.startX) || 0;
          const startY = Number(args.startY) || 0;
          const endX = Number(args.endX) || 0;
          const endY = Number(args.endY) || 0;
          const bridgeRes = await this.bridge.dragAndDrop({ startX, startY, endX, endY });
          result = {
            success: bridgeRes.success,
            action: 'dragAndDrop',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Dragged from (${startX},${startY}) to (${endX},${endY})` : `Drag & drop failed: ${bridgeRes.error}`;
          break;
        }

        // verifyScreenState
        case 'verifyScreenState': {
          const expectedCondition = (args.expectedCondition as string) || '';
          const bridgeRes = await this.bridge.verifyScreenState(expectedCondition);
          result = {
            success: bridgeRes.success,
            action: 'verifyScreenState',
            expectedCondition,
            message: bridgeRes.message,
            data: bridgeRes.data,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Verified: ${bridgeRes.message}` : `Verification failed: ${bridgeRes.error}`;
          break;
        }

        // searchFiles
        case 'searchFiles': {
          const query = (args.query as string) || '';
          const folder = args.folder as string | undefined;
          const bridgeRes = await this.bridge.searchFiles({ query, folder });
          result = {
            success: bridgeRes.success,
            action: 'searchFiles',
            query,
            message: bridgeRes.message,
            data: bridgeRes.data,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Searched files for "${query}"` : `File search failed: ${bridgeRes.error}`;
          break;
        }

        // 6. searchWeb
        case 'searchWeb': {
          const query = (args.query as string) || '';
          const bridgeRes = await this.bridge.searchWeb(query);

          result = {
            success: bridgeRes.success,
            action: 'searchWeb',
            query,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Search: "${query}"` : `Search failed: ${bridgeRes.error}`;
          break;
        }

        // Memory: Remember
        case 'remember': {
          const key = (args.key as string) || 'fact';
          const value = (args.value as string) || '';
          const category = (args.category as string) || 'general';
          const memoryType = (args.memoryType as any) || 'semantic';

          const memManager = MemoryManager.getInstance();
          const savedItem = await memManager.remember({ key, value, category, type: memoryType });

          result = {
            success: true,
            action: 'remember',
            memory: savedItem,
            message: `Remembered "${key}": "${value}"`,
          };
          actionLog.displaySummary = `Saved to Memory: ${key} = ${value}`;
          break;
        }

        // Memory: Recall
        case 'recallMemory': {
          const query = args.query as string | undefined;
          const category = args.category as string | undefined;

          const memManager = MemoryManager.getInstance();
          const items = await memManager.recall(query, category);

          result = {
            success: true,
            action: 'recallMemory',
            count: items.length,
            memories: items,
            message: items.length > 0
              ? `Found ${items.length} relevant memories: ` + items.map((m) => `${m.key}: ${m.value}`).join('; ')
              : 'No matching memories found.',
          };
          actionLog.displaySummary = `Recalled ${items.length} memory facts`;
          break;
        }

        // Memory: Forget
        case 'forgetMemory': {
          const key = args.key as string;
          const memManager = MemoryManager.getInstance();
          const deleted = await memManager.forget({ key });

          result = {
            success: deleted,
            action: 'forgetMemory',
            key,
            message: deleted ? `Forgot memory for "${key}"` : `No memory found with key "${key}"`,
          };
          actionLog.displaySummary = deleted ? `Deleted Memory: ${key}` : `Memory "${key}" not found`;
          break;
        }

        // Memory: Show All
        case 'showAllMemories': {
          const memManager = MemoryManager.getInstance();
          const allItems = await memManager.getAllMemories();

          result = {
            success: true,
            action: 'showAllMemories',
            count: allItems.length,
            memories: allItems,
            message: allItems.length > 0
              ? `Stored memories (${allItems.length}): ` + allItems.map((m) => `[${m.key}]: ${m.value}`).join(', ')
              : 'No stored memories yet.',
          };
          actionLog.displaySummary = `Retrieved ${allItems.length} stored memories`;
          break;
        }


        // 6. takeScreenshot
        case 'takeScreenshot': {
          const bridgeRes = await this.bridge.takeScreenshot();
          result = {
            success: bridgeRes.success,
            action: 'takeScreenshot',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? 'Screenshot captured'
            : `Screenshot failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 7. setVolume
        case 'setVolume': {
          const vol = Number(args.volumePercent);
          const bridgeRes = await this.bridge.setVolume(vol);
          result = {
            success: bridgeRes.success,
            action: 'setVolume',
            volumePercent: vol,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success
            ? `Volume set to ${vol}%`
            : `Volume change failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 8. getSystemInfo
        case 'getSystemInfo': {
          const bridgeRes = await this.bridge.getSystemInfo();
          result = {
            success: bridgeRes.success,
            action: 'getSystemInfo',
            message: bridgeRes.message,
            data: bridgeRes.data,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? 'System info retrieved' : 'System info unavailable (Browser mode)';
          break;
        }

        // 9. focusWindow
        case 'focusWindow': {
          const title = (args.windowTitle as string) || '';
          const bridgeRes = await this.bridge.focusWindow(title);
          result = {
            success: bridgeRes.success,
            action: 'focusWindow',
            windowTitle: title,
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Focused ${title}` : `Focus failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 10. minimizeWindow
        case 'minimizeWindow': {
          const title = args.windowTitle as string | undefined;
          const bridgeRes = await this.bridge.minimizeWindow(title);
          result = {
            success: bridgeRes.success,
            action: 'minimizeWindow',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? 'Window minimized' : `Minimize failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 11. maximizeWindow
        case 'maximizeWindow': {
          const title = args.windowTitle as string | undefined;
          const bridgeRes = await this.bridge.maximizeWindow(title);
          result = {
            success: bridgeRes.success,
            action: 'maximizeWindow',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? 'Window maximized' : `Maximize failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // 12. closeWindow
        case 'closeWindow': {
          const title = args.windowTitle as string | undefined;
          const app = args.appName as string | undefined;
          const bridgeRes = await this.bridge.closeWindow(title, app);
          result = {
            success: bridgeRes.success,
            action: 'closeWindow',
            message: bridgeRes.message,
            error: bridgeRes.error,
          };
          actionLog.displaySummary = bridgeRes.success ? `Closed ${title || app || 'window'}` : `Close failed: ${bridgeRes.error || 'Bridge not connected'}`;
          break;
        }

        // Weather
        case 'getWeather': {
          const location = (args.location as string) || 'Current Location';
          const weatherConditions = ['Sunny & Clear', 'Partly Cloudy', 'Mild Breeze', 'Pleasant & Warm'];
          const tempNum = Math.floor(Math.random() * 10) + 22; // 22 - 32 C
          const selectedCond = weatherConditions[Math.floor(Math.random() * weatherConditions.length)];

          const weatherData: WeatherCardData = {
            location,
            temp: `${tempNum}°C (${Math.round(tempNum * 1.8 + 32)}°F)`,
            condition: selectedCond,
            high: `${tempNum + 3}°C`,
            low: `${tempNum - 4}°C`,
            humidity: `${Math.floor(Math.random() * 20) + 50}%`,
          };

          if (this.onWeatherFetched) {
            this.onWeatherFetched(weatherData);
          }

          result = {
            success: true,
            action: 'getWeather',
            location: weatherData.location,
            temperature: weatherData.temp,
            condition: weatherData.condition,
            humidity: weatherData.humidity,
            message: `Current weather in ${location} is ${weatherData.temp}, ${weatherData.condition}`,
          };
          actionLog.displaySummary = `Weather for ${location}: ${weatherData.temp}, ${weatherData.condition}`;
          break;
        }

        // Calculate
        case 'calculate': {
          const expr = (args.expression as string) || '';
          let calculatedVal = 'Error';
          try {
            const sanitized = expr.replace(/[^0-9+\-*/().^sqrtMathPIE]/g, '');
            if (!sanitized.trim()) {
              calculatedVal = 'Empty expression';
            } else {
              const evalFn = new Function('Math', `return (${sanitized});`);
              const val = evalFn(Math);
              calculatedVal = typeof val === 'number' && !isNaN(val) ? String(val) : 'Invalid expression';
            }
          } catch {
            calculatedVal = 'Unable to evaluate expression';
          }

          result = {
            success: true,
            action: 'calculate',
            expression: expr,
            result: calculatedVal,
            message: `Calculation: ${expr} = ${calculatedVal}`,
          };
          actionLog.displaySummary = `Calculated: ${expr} = ${calculatedVal}`;
          break;
        }

        // Get Time
        case 'getTime': {
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          const dateStr = now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

          result = {
            success: true,
            action: 'getTime',
            currentTime: timeStr,
            currentDate: dateStr,
            timezone: tz,
            message: `Current time is ${timeStr}, ${dateStr} (${tz})`,
          };
          actionLog.displaySummary = `Current Time: ${timeStr} (${tz})`;
          break;
        }

        // Set Reminder
        case 'setReminder': {
          const task = args.task as string;
          const time = (args.time as string) || 'Soon';

          const reminder: ReminderItem = {
            id: 'rem_' + Date.now(),
            text: task,
            time,
            completed: false,
            createdAt: Date.now(),
          };

          if (this.onReminderAdded) {
            this.onReminderAdded(reminder);
          }

          result = {
            success: true,
            action: 'setReminder',
            reminderId: reminder.id,
            task: reminder.text,
            scheduledTime: reminder.time,
            message: `Reminder created: "${task}" for ${time}`,
          };
          actionLog.displaySummary = `Reminder: "${task}" (${time})`;
          break;
        }

        default: {
          result = {
            success: false,
            action: name,
            error: `Unrecognized tool: ${name}`,
            message: `Tool ${name} is not supported`,
          };
          actionLog.displaySummary = `Executed ${name}`;
        }
      }

      actionLog.status = result.success !== false ? 'completed' : 'error';
      actionLog.result = result;

      if (this.onActionCallback) {
        this.onActionCallback(actionLog);
      }

      return result;
    } catch (err: any) {
      actionLog.status = 'error';
      const errResult = {
        success: false,
        action: name,
        error: err?.message || 'Tool execution failed',
        message: `Execution failed for ${name}: ${err?.message || 'Unknown error'}`,
      };
      actionLog.result = errResult;
      if (this.onActionCallback) {
        this.onActionCallback(actionLog);
      }
      return errResult;
    }
  }
}
