/**
 * RITU AI — Background Service Worker (Manifest V3)
 * Handles shortcuts (Ctrl+M), context menus, side panel routing, tab context, and API communications.
 */

const DEFAULT_SETTINGS = {
  enabled: true,
  floatingButtonEnabled: true,
  selectionTooltipEnabled: true,
  preferredLanguage: 'hinglish', // 'hinglish' | 'hindi' | 'english' | 'gujarati'
  serverUrl: 'http://localhost:3000',
  autoIncludePageContext: true,
  memorySync: true
};

let pendingContext = null;

// Initialize extension on install or update
chrome.runtime.onInstalled.addListener(async () => {
  console.log('[Ritu AI Extension] Installed successfully.');
  
  // Set default settings if not already stored
  const existing = await chrome.storage.local.get('ritu_settings');
  if (!existing.ritu_settings) {
    await chrome.storage.local.set({ ritu_settings: DEFAULT_SETTINGS });
  }

  // Create Context Menus
  createContextMenus();
});

// Configure Context Menus
function createContextMenus() {
  chrome.contextMenus.removeAll(() => {
    // 1. Ask Ritu for selected text
    chrome.contextMenus.create({
      id: 'ritu-ask-selection',
      title: '✨ Ask Ritu about "%s"',
      contexts: ['selection']
    });

    // 2. Explain in simple Hinglish
    chrome.contextMenus.create({
      id: 'ritu-explain-hinglish',
      title: '🇮🇳 Explain in Hinglish with Ritu',
      contexts: ['selection']
    });

    // 3. Summarize whole page
    chrome.contextMenus.create({
      id: 'ritu-summarize-page',
      title: '📄 Summarize Page with Ritu',
      contexts: ['page']
    });

    // 4. Open Ritu Side Panel
    chrome.contextMenus.create({
      id: 'ritu-open-sidepanel',
      title: '🤖 Open Ritu Side Panel (Ctrl+M)',
      contexts: ['page', 'selection']
    });
  });
}

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;

  if (info.menuItemId === 'ritu-open-sidepanel') {
    openSidePanelForTab(tab.id);
    return;
  }

  if (info.menuItemId === 'ritu-ask-selection' || info.menuItemId === 'ritu-explain-hinglish') {
    pendingContext = {
      type: 'selection',
      text: info.selectionText,
      mode: info.menuItemId === 'ritu-explain-hinglish' ? 'explain' : 'chat',
      tabId: tab.id,
      tabTitle: tab.title,
      tabUrl: tab.url,
      timestamp: Date.now()
    };
    await openSidePanelForTab(tab.id);
    return;
  }

  if (info.menuItemId === 'ritu-summarize-page') {
    pendingContext = {
      type: 'summarize',
      tabId: tab.id,
      tabTitle: tab.title,
      tabUrl: tab.url,
      timestamp: Date.now()
    };
    await openSidePanelForTab(tab.id);
    return;
  }
});

// Listen for global keyboard shortcuts (Ctrl+M / Command+M)
chrome.commands.onCommand.addListener(async (command) => {
  console.log('[Ritu Background] Received command:', command);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab && tab.id) {
    await openSidePanelForTab(tab.id);
  }
});

// Helper to open Side Panel safely across Chrome versions
async function openSidePanelForTab(tabId) {
  try {
    if (chrome.sidePanel && chrome.sidePanel.open) {
      await chrome.sidePanel.open({ tabId });
      return true;
    }
  } catch (err) {
    console.warn('[Ritu Background] SidePanel open error:', err);
  }
  return false;
}

// Listen for messages from Content Scripts, Popup, and Side Panel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const handler = async () => {
    switch (request.type) {
      case 'RITU_GET_SETTINGS': {
        const data = await chrome.storage.local.get('ritu_settings');
        return data.ritu_settings || DEFAULT_SETTINGS;
      }

      case 'RITU_SAVE_SETTINGS': {
        const current = await chrome.storage.local.get('ritu_settings');
        const updated = { ...(current.ritu_settings || DEFAULT_SETTINGS), ...request.settings };
        await chrome.storage.local.set({ ritu_settings: updated });
        return { success: true, settings: updated };
      }

      case 'RITU_OPEN_SIDEPANEL': {
        const targetTabId = (sender.tab && sender.tab.id) ? sender.tab.id : request.tabId;
        if (request.context) {
          pendingContext = {
            ...request.context,
            tabId: targetTabId,
            timestamp: Date.now()
          };
        }
        if (targetTabId) {
          const opened = await openSidePanelForTab(targetTabId);
          return { success: opened };
        }
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (activeTab && activeTab.id) {
          const opened = await openSidePanelForTab(activeTab.id);
          return { success: opened };
        }
        return { success: false, error: 'No active tab found' };
      }

      case 'RITU_GET_PENDING_CONTEXT': {
        const ctx = pendingContext;
        // Consume if fresh (within 30 seconds)
        if (ctx && Date.now() - ctx.timestamp < 30000) {
          pendingContext = null;
          return { hasContext: true, context: ctx };
        }
        return { hasContext: false };
      }

      case 'RITU_CALL_API': {
        return await callRituBackend(request.endpoint || '/api/extension/chat', request.payload);
      }

      case 'RITU_EXECUTE_BROWSER_ACTION': {
        return await executeBrowserAction(request.action, request.params);
      }

      default:
        return { error: 'Unknown message type: ' + request.type };
    }
  };

  handler().then(sendResponse).catch(err => {
    sendResponse({ error: err.message || 'Internal background error' });
  });

  return true; // Keep asynchronous message channel open
});

/**
 * Execute real browser actions requested by user
 */
async function executeBrowserAction(action, params = {}) {
  try {
    switch (action) {
      case 'open_tab': {
        if (!params.url) throw new Error('URL required');
        let fullUrl = params.url;
        if (!/^https?:\/\//i.test(fullUrl)) {
          fullUrl = 'https://' + fullUrl;
        }
        const newTab = await chrome.tabs.create({ url: fullUrl, active: true });
        return { success: true, tabId: newTab.id, message: `Opened ${fullUrl}` };
      }

      case 'search_google': {
        if (!params.query) throw new Error('Search query required');
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(params.query)}`;
        const searchTab = await chrome.tabs.create({ url: searchUrl, active: true });
        return { success: true, tabId: searchTab.id, message: `Searching Google for "${params.query}"` };
      }

      case 'open_youtube': {
        let ytUrl = 'https://www.youtube.com';
        if (params.query) {
          ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(params.query)}`;
        }
        const ytTab = await chrome.tabs.create({ url: ytUrl, active: true });
        return { success: true, tabId: ytTab.id, message: `Opened YouTube for "${params.query || 'Home'}"` };
      }

      case 'close_tab': {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.id) {
          await chrome.tabs.remove(tab.id);
          return { success: true, message: 'Current tab closed' };
        }
        return { success: false, error: 'No active tab to close' };
      }

      default:
        return { success: false, error: `Unknown browser action: ${action}` };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Communicates securely with Ritu AI Backend Server
 */
async function callRituBackend(endpoint, payload) {
  const settingsData = await chrome.storage.local.get('ritu_settings');
  const settings = settingsData.ritu_settings || DEFAULT_SETTINGS;
  const baseUrl = settings.serverUrl || 'http://localhost:3000';
  const fullUrl = `${baseUrl.replace(/\/+$/, '')}${endpoint}`;

  try {
    const response = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      let parsedErr = errorText;
      try {
        parsedErr = JSON.parse(errorText).error || errorText;
      } catch (e) {}
      throw new Error(`Server returned ${response.status}: ${parsedErr}`);
    }

    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    console.error('[Ritu Background] Backend API request failed:', err);
    return {
      success: false,
      error: err.message || 'Failed to connect to Ritu AI server. Please make sure Ritu app is running.'
    };
  }
}
